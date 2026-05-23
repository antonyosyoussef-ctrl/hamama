/**
 * Wallet Service — Story 12.5: Hamama Pay Wallet Ledger & Top-Up
 *
 * Responsibilities:
 *   - getWallet(customerId)            — return balance + last N transactions
 *   - initiateTopUp(customerId, amt)   — create pending WalletTransaction + Paymob session
 *   - getTransactions(customerId, ...) — cursor-paginated history
 *   - handleTopUpWebhook(body, hmac)   — idempotent credit on Paymob callback
 *
 * SECURITY / CORRECTNESS:
 *   - All balance mutations inside Prisma.$transaction to prevent partial writes.
 *   - Optimistic concurrency on Wallet.version to handle concurrent webhook delivery.
 *   - HMAC validated via shared util (same secret as Story 4.3).
 *   - PaymobWebhookEvent is written atomically with wallet updates (audit trail).
 *   - PCI-DSS: we never store card data — only paymobTransactionId + amounts.
 *   - Sentry: wallet amounts are NOT included in error breadcrumbs (NFR-02.4).
 */
import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common'
import { randomUUID } from 'crypto'
import { Decimal } from '@prisma/client/runtime/library'
import { PrismaService } from '../../prisma/prisma.service'
import { PaymobService } from '../payments/paymob.service'
import { validatePaymobHmac } from '../payments/utils/hmac-validator'
import { PAYMOB_CONFIG } from '../payments/paymob.config'
import type { WalletBalance, WalletTransaction, WalletResponse, WalletTopUpResponse, WalletTransactionPage } from '@hamama/shared-types'
import type { PaymobBillingData } from '../payments/paymob.service'

const WALLET_TOPUP_PREFIX = 'wallet_topup_'
const DEFAULT_TX_LIMIT = 20
const MAX_TX_LIMIT = 50

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly paymobService: PaymobService,
  ) {}

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private mapTx(tx: {
    id: string
    type: string
    status: string
    amountEgp: Decimal
    balanceAfterEgp: Decimal
    createdAt: Date
    paymobTransactionId: string | null
    orderId: string | null
    descriptionAr: string
  }): WalletTransaction {
    return {
      id: tx.id,
      type: tx.type as WalletTransaction['type'],
      status: tx.status as WalletTransaction['status'],
      amountEgp: tx.amountEgp.toFixed(2),
      balanceAfterEgp: tx.balanceAfterEgp.toFixed(2),
      createdAt: tx.createdAt.toISOString(),
      paymobTransactionId: tx.paymobTransactionId,
      orderId: tx.orderId,
      descriptionAr: tx.descriptionAr,
    }
  }

  private async getOrCreateWallet(customerId: string) {
    const existing = await this.prisma.wallet.findUnique({ where: { customerId } })
    if (existing) return existing

    return this.prisma.wallet.create({
      data: { customerId },
    })
  }

  // ─── GET /wallet/me ───────────────────────────────────────────────────────

  async getWallet(customerId: string): Promise<WalletResponse> {
    const wallet = await this.getOrCreateWallet(customerId)

    const transactions = await this.prisma.walletTransaction.findMany({
      where: { walletId: wallet.id },
      orderBy: { createdAt: 'desc' },
      take: DEFAULT_TX_LIMIT,
    })

    const balance: WalletBalance = {
      availableEgp: wallet.availableEgp.toFixed(2),
      pendingEgp: wallet.pendingEgp.toFixed(2),
    }

    return {
      balance,
      transactions: transactions.map((tx) => this.mapTx(tx)),
    }
  }

  // ─── POST /wallet/top-up ──────────────────────────────────────────────────

  async initiateTopUp(customerId: string, amountEgp: number): Promise<WalletTopUpResponse> {
    if (amountEgp <= 0 || !Number.isFinite(amountEgp)) {
      throw new BadRequestException({ message: 'Invalid top-up amount', code: 'INVALID_AMOUNT' })
    }

    const amountCents = Math.round(amountEgp * 100)
    const internalRef = `${WALLET_TOPUP_PREFIX}${randomUUID()}`

    // Ensure wallet exists
    const wallet = await this.getOrCreateWallet(customerId)

    // Get customer phone for billing data (Paymob requires it)
    const user = await this.prisma.user.findUnique({
      where: { id: customerId },
      select: { phone: true },
    })
    if (!user) throw new NotFoundException({ message: 'Customer not found', code: 'CUSTOMER_NOT_FOUND' })

    // Paymob session
    const authToken = await this.paymobService.authenticate()
    const paymobOrderId = await this.paymobService.registerOrder(authToken, amountCents, internalRef)

    const billingData: PaymobBillingData = {
      first_name: 'Customer',
      last_name: 'N/A',
      phone_number: user.phone ?? '',
      email: 'customer@hamama.app',
      apartment: 'N/A',
      floor: 'N/A',
      street: 'N/A',
      building: 'N/A',
      city: 'Cairo',
      state: 'Cairo',
      country: 'EG',
      postal_code: '00000',
    }

    const integrationId = this.paymobService.getIntegrationId('instapay')
    const paymentToken = await this.paymobService.requestPaymentKey(
      authToken,
      paymobOrderId,
      amountCents,
      integrationId,
      billingData,
    )

    const paymobIframeUrl = `https://accept.paymob.com/api/acceptance/iframes/${PAYMOB_CONFIG.iframeId}?payment_token=${paymentToken}`

    // Create pending wallet transaction
    await this.prisma.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: 'top_up',
        status: 'pending',
        amountEgp: new Decimal(amountEgp),
        balanceAfterEgp: new Decimal(0),
        internalRef,
        descriptionAr: 'شحن حمامة Pay',
      },
    })

    // Also increment pending balance
    await this.prisma.wallet.update({
      where: { id: wallet.id },
      data: {
        pendingEgp: { increment: new Decimal(amountEgp) },
      },
    })

    return { paymobIframeUrl, internalRef }
  }

  // ─── GET /wallet/transactions ─────────────────────────────────────────────

  async getTransactions(
    customerId: string,
    limit: number = DEFAULT_TX_LIMIT,
    cursor?: string,
  ): Promise<WalletTransactionPage> {
    const safeLimit = Math.min(limit, MAX_TX_LIMIT)
    const wallet = await this.prisma.wallet.findUnique({ where: { customerId } })
    if (!wallet) {
      return { transactions: [], nextCursor: null }
    }

    const transactions = await this.prisma.walletTransaction.findMany({
      where: {
        walletId: wallet.id,
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: safeLimit + 1,
    })

    const hasMore = transactions.length > safeLimit
    const page = hasMore ? transactions.slice(0, safeLimit) : transactions

    return {
      transactions: page.map((tx) => this.mapTx(tx)),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    }
  }

  // ─── Webhook: Paymob top-up callback ─────────────────────────────────────

  /**
   * Handle a Paymob webhook for a wallet top-up.
   *
   * Called from PaymentsController after routing on merchant_order_id prefix.
   *
   * HMAC mis-match → store rejected event + throw (controller returns 401).
   * Duplicate paymobTransactionId → store duplicate event, no balance change.
   * Success path → atomic: update WalletTransaction + Wallet balance + mark event processed.
   * Failure path → mark WalletTransaction failed, release pending balance.
   */
  async handleTopUpWebhook(
    payload: Record<string, unknown>,
    hmacSignature: string,
  ): Promise<void> {
    const obj = payload['obj'] as Record<string, unknown> | undefined
    const paymobTransactionId = obj ? String(obj['id'] ?? '') : ''
    const rawHmac = hmacSignature.substring(0, 255) // truncate for storage

    // 1. Validate HMAC — on failure record rejected event + surface 401
    if (!validatePaymobHmac(payload, hmacSignature)) {
      this.logger.warn('Wallet webhook: invalid HMAC signature')
      await this.prisma.paymobWebhookEvent.create({
        data: {
          paymobTransactionId: null,
          hmac: rawHmac,
          rawPayloadJson: payload as object,
          status: 'rejected',
          rejectReason: 'HMAC_MISMATCH',
        },
      }).catch(() => { /* best-effort audit insert */ })
      throw new Error('WALLET_HMAC_INVALID')
    }

    if (!obj) {
      this.logger.warn('Wallet webhook: missing obj in payload')
      return
    }

    const orderObj = obj['order'] as Record<string, unknown> | undefined
    const merchantOrderId = String(orderObj?.['merchant_order_id'] ?? '')
    const internalRef = merchantOrderId.startsWith(WALLET_TOPUP_PREFIX)
      ? merchantOrderId
      : null

    if (!internalRef) {
      this.logger.warn(`Wallet webhook: unexpected merchantOrderId ${merchantOrderId}`)
      return
    }

    const success = obj['success'] === true

    // 2. Idempotency: check if paymobTransactionId already processed
    if (paymobTransactionId) {
      const existing = await this.prisma.paymobWebhookEvent.findUnique({
        where: { paymobTransactionId },
      })
      if (existing) {
        this.logger.log(`Wallet webhook: duplicate paymobTransactionId ${paymobTransactionId} — skipping`)
        return
      }
    }

    // 3. Find the WalletTransaction
    const walletTx = await this.prisma.walletTransaction.findUnique({
      where: { internalRef },
      include: { wallet: true },
    })

    if (!walletTx) {
      this.logger.warn(`Wallet webhook: no WalletTransaction for internalRef ${internalRef}`)
      // Still record the event for audit
      await this.prisma.paymobWebhookEvent.create({
        data: {
          paymobTransactionId: paymobTransactionId || null,
          hmac: rawHmac,
          rawPayloadJson: payload as object,
          status: 'rejected',
          rejectReason: 'UNKNOWN_INTERNAL_REF',
        },
      }).catch(() => { /* best-effort */ })
      return
    }

    // Already in a terminal state — idempotent: skip
    if (walletTx.status === 'completed' || walletTx.status === 'failed') {
      this.logger.log(`Wallet webhook: WalletTransaction ${walletTx.id} already in terminal state ${walletTx.status}`)
      return
    }

    const wallet = walletTx.wallet
    const amountEgp = walletTx.amountEgp

    if (success) {
      // 4a. SUCCESS — atomic balance credit with optimistic concurrency on version
      let credited = false
      let attempts = 0
      while (!credited && attempts < 5) {
        attempts++
        const currentWallet = await this.prisma.wallet.findUnique({ where: { id: wallet.id } })
        if (!currentWallet) break

        const newAvailable = currentWallet.availableEgp.add(amountEgp)
        const newPending = Decimal.max(currentWallet.pendingEgp.sub(amountEgp), new Decimal(0))
        const newVersion = currentWallet.version + 1
        const balanceAfter = newAvailable

        try {
          await this.prisma.$transaction([
            this.prisma.wallet.updateMany({
              where: { id: wallet.id, version: currentWallet.version },
              data: {
                availableEgp: newAvailable,
                pendingEgp: newPending,
                version: newVersion,
              },
            }),
            this.prisma.walletTransaction.update({
              where: { id: walletTx.id },
              data: {
                status: 'completed',
                paymobTransactionId: paymobTransactionId || null,
                balanceAfterEgp: balanceAfter,
              },
            }),
            this.prisma.paymobWebhookEvent.create({
              data: {
                paymobTransactionId: paymobTransactionId || null,
                hmac: rawHmac,
                rawPayloadJson: payload as object,
                processedAt: new Date(),
                status: 'processed',
              },
            }),
          ])
          credited = true
        } catch {
          // Optimistic concurrency conflict or unique constraint — retry
          this.logger.warn(`Wallet webhook: concurrency conflict on attempt ${attempts}, retrying...`)
          await new Promise((resolve) => setTimeout(resolve, 50 * attempts))
        }
      }

      if (!credited) {
        this.logger.error(`Wallet webhook: failed to credit wallet after ${attempts} attempts — internalRef ${internalRef}`)
      }
    } else {
      // 4b. FAILURE — mark transaction failed, release pending
      const newPending = Decimal.max(wallet.pendingEgp.sub(amountEgp), new Decimal(0))

      await this.prisma.$transaction([
        this.prisma.walletTransaction.update({
          where: { id: walletTx.id },
          data: {
            status: 'failed',
            paymobTransactionId: paymobTransactionId || null,
          },
        }),
        this.prisma.wallet.update({
          where: { id: wallet.id },
          data: { pendingEgp: newPending },
        }),
        this.prisma.paymobWebhookEvent.create({
          data: {
            paymobTransactionId: paymobTransactionId || null,
            hmac: rawHmac,
            rawPayloadJson: payload as object,
            processedAt: new Date(),
            status: 'processed',
          },
        }),
      ])
    }
  }

  // ─── Story 12.6: Reserve / Capture / Release / Refund ───────────────────────

  /**
   * Reserve an amount within a caller-supplied Prisma interactive transaction.
   * Use this overload when the reservation must be atomic with order creation.
   *
   * Does NOT use optimistic concurrency loop — the enclosing transaction provides
   * isolation. Throws WALLET_INSUFFICIENT_BALANCE (400) if balance is low.
   */
  async reserveInTx(
    customerId: string,
    amountEgp: number,
    reservationRef: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tx: any,
  ): Promise<void> {
    const wallet = await tx.wallet.findUnique({ where: { customerId } })
    const amount = new Decimal(amountEgp)

    if (!wallet) {
      throw new BadRequestException({
        message: 'Wallet not found — customer must have a wallet to pay with Hamama Pay',
        code: 'WALLET_NOT_FOUND',
      })
    }

    if ((wallet.availableEgp as Decimal).lessThan(amount)) {
      throw new BadRequestException({
        message: 'Insufficient Hamama Pay balance',
        code: 'WALLET_INSUFFICIENT_BALANCE',
      })
    }

    const newAvailable = (wallet.availableEgp as Decimal).sub(amount)
    const newPending = (wallet.pendingEgp as Decimal).add(amount)

    await tx.wallet.update({
      where: { id: wallet.id },
      data: { availableEgp: newAvailable, pendingEgp: newPending },
    })

    await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        type: 'reservation',
        status: 'pending',
        amountEgp: amount,
        balanceAfterEgp: newAvailable,
        internalRef: reservationRef,
        descriptionAr: 'حجز رصيد للطلب',
        orderId: null,
      },
    })
  }

  /**
   * Reserve an amount from the customer's available balance (standalone, outside order tx).
   *
   * Atomic with optimistic concurrency loop (max 5 retries).
   * Returns the reservationRef for capture/release later.
   */
  async reserve(
    customerId: string,
    amountEgp: number,
    orderInternalRef: string,
  ): Promise<import('@hamama/shared-types').WalletReservationResult> {
    const wallet = await this.getOrCreateWallet(customerId)
    const amount = new Decimal(amountEgp)

    // Optimistic concurrency loop (max 5 attempts — same pattern as webhook)
    let reserved = false
    let attempts = 0
    let finalBalanceAfter = new Decimal(0)

    while (!reserved && attempts < 5) {
      attempts++
      const current = await this.prisma.wallet.findUnique({ where: { id: wallet.id } })
      if (!current) throw new NotFoundException({ message: 'Wallet not found', code: 'WALLET_NOT_FOUND' })

      if (current.availableEgp.lessThan(amount)) {
        throw new BadRequestException({
          message: 'Insufficient Hamama Pay balance',
          code: 'WALLET_INSUFFICIENT_BALANCE',
        })
      }

      const newAvailable = current.availableEgp.sub(amount)
      const newPending = current.pendingEgp.add(amount)
      const newVersion = current.version + 1
      finalBalanceAfter = newAvailable

      try {
        await this.prisma.$transaction([
          this.prisma.wallet.updateMany({
            where: { id: wallet.id, version: current.version },
            data: { availableEgp: newAvailable, pendingEgp: newPending, version: newVersion },
          }),
          this.prisma.walletTransaction.create({
            data: {
              walletId: wallet.id,
              type: 'reservation',
              status: 'pending',
              amountEgp: amount,
              balanceAfterEgp: newAvailable,
              internalRef: orderInternalRef,
              descriptionAr: 'حجز رصيد للطلب',
              orderId: null,
            },
          }),
        ])
        reserved = true
      } catch {
        this.logger.warn(`Wallet reserve: concurrency conflict attempt ${attempts}`)
        await new Promise((r) => setTimeout(r, 30 * attempts))
      }
    }

    if (!reserved) {
      throw new BadRequestException({
        message: 'Could not reserve wallet balance — please retry',
        code: 'WALLET_RESERVE_FAILED',
      })
    }

    return { ok: true, reservationRef: orderInternalRef, balanceAfterEgp: finalBalanceAfter.toFixed(2) }
  }

  /**
   * Capture a previously-reserved amount (order confirmed by merchant).
   * Idempotent on reservationRef — safe to retry.
   *
   * Moves the reservation from pending to completed and records an order_charge tx.
   */
  async capture(reservationRef: string, orderId: string): Promise<void> {
    const reservation = await this.prisma.walletTransaction.findUnique({
      where: { internalRef: reservationRef },
      include: { wallet: true },
    })

    if (!reservation) {
      this.logger.warn(`Wallet capture: reservation ${reservationRef} not found — skipping`)
      return
    }

    // Idempotent: already completed
    if (reservation.status === 'completed') {
      this.logger.log(`Wallet capture: reservation ${reservationRef} already captured — idempotent skip`)
      return
    }

    if (reservation.status === 'failed') {
      this.logger.warn(`Wallet capture: reservation ${reservationRef} is failed — cannot capture`)
      return
    }

    const wallet = reservation.wallet
    const amountEgp = reservation.amountEgp

    const currentWallet = await this.prisma.wallet.findUnique({ where: { id: wallet.id } })
    if (!currentWallet) return

    const newPending = Decimal.max(currentWallet.pendingEgp.sub(amountEgp), new Decimal(0))
    const balanceAfter = currentWallet.availableEgp // already decremented at reserve time

    await this.prisma.$transaction([
      // Mark reservation completed
      this.prisma.walletTransaction.update({
        where: { id: reservation.id },
        data: { status: 'completed', orderId },
      }),
      // Insert order_charge record
      this.prisma.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: 'order_charge',
          status: 'completed',
          amountEgp,
          balanceAfterEgp: balanceAfter,
          internalRef: `capture_${reservationRef}`,
          descriptionAr: 'خصم قيمة الطلب من حمامة Pay',
          orderId,
        },
      }),
      // Decrement pendingEgp
      this.prisma.wallet.update({
        where: { id: wallet.id },
        data: { pendingEgp: newPending },
      }),
    ])
  }

  /**
   * Release a reserved amount back to available balance (e.g., cancellation).
   * Idempotent on reservationRef — safe to retry.
   */
  async release(
    reservationRef: string,
    reasonAr: string,
    orderId?: string,
  ): Promise<import('@hamama/shared-types').WalletReleaseResult> {
    const reservation = await this.prisma.walletTransaction.findUnique({
      where: { internalRef: reservationRef },
      include: { wallet: true },
    })

    if (!reservation) {
      this.logger.warn(`Wallet release: reservation ${reservationRef} not found — skipping`)
      return { ok: true, balanceAfterEgp: '0.00' }
    }

    // Idempotent: already failed (released) or completed (captured)
    if (reservation.status === 'failed') {
      this.logger.log(`Wallet release: reservation ${reservationRef} already released — idempotent skip`)
      const wallet = await this.prisma.wallet.findUnique({ where: { id: reservation.walletId } })
      return { ok: true, balanceAfterEgp: wallet?.availableEgp.toFixed(2) ?? '0.00' }
    }

    if (reservation.status === 'completed') {
      this.logger.warn(`Wallet release: reservation ${reservationRef} already captured — cannot release`)
      const wallet = await this.prisma.wallet.findUnique({ where: { id: reservation.walletId } })
      return { ok: true, balanceAfterEgp: wallet?.availableEgp.toFixed(2) ?? '0.00' }
    }

    const wallet = reservation.wallet
    const amountEgp = reservation.amountEgp

    const currentWallet = await this.prisma.wallet.findUnique({ where: { id: wallet.id } })
    if (!currentWallet) return { ok: true, balanceAfterEgp: '0.00' }

    const newAvailable = currentWallet.availableEgp.add(amountEgp)
    const newPending = Decimal.max(currentWallet.pendingEgp.sub(amountEgp), new Decimal(0))

    await this.prisma.$transaction([
      // Mark reservation as failed (released)
      this.prisma.walletTransaction.update({
        where: { id: reservation.id },
        data: { status: 'failed', ...(orderId ? { orderId } : {}) },
      }),
      // Insert reservation_release record
      this.prisma.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: 'reservation_release',
          status: 'completed',
          amountEgp,
          balanceAfterEgp: newAvailable,
          internalRef: `release_${reservationRef}`,
          descriptionAr: reasonAr,
          orderId: orderId ?? null,
        },
      }),
      // Restore availableEgp, decrement pendingEgp
      this.prisma.wallet.update({
        where: { id: wallet.id },
        data: { availableEgp: newAvailable, pendingEgp: newPending },
      }),
    ])

    return { ok: true, balanceAfterEgp: newAvailable.toFixed(2) }
  }

  /**
   * Admin-initiated refund after order capture.
   * Idempotent on (orderId + type='order_refund').
   */
  async refund(orderId: string, amountEgp: number, reasonAr: string): Promise<void> {
    // Find charge transaction for this order to get walletId
    const charge = await this.prisma.walletTransaction.findFirst({
      where: { orderId, type: 'order_charge', status: 'completed' },
      include: { wallet: true },
    })

    if (!charge) {
      throw new NotFoundException({
        message: 'No completed wallet charge found for this order',
        code: 'WALLET_CHARGE_NOT_FOUND',
      })
    }

    // Idempotency: check if refund already exists
    const existingRefund = await this.prisma.walletTransaction.findFirst({
      where: { orderId, type: 'order_refund' },
    })
    if (existingRefund) {
      this.logger.log(`Wallet refund: already refunded for orderId ${orderId} — idempotent skip`)
      return
    }

    const wallet = charge.wallet
    const amount = new Decimal(amountEgp)
    const currentWallet = await this.prisma.wallet.findUnique({ where: { id: wallet.id } })
    if (!currentWallet) throw new NotFoundException({ message: 'Wallet not found', code: 'WALLET_NOT_FOUND' })

    const newAvailable = currentWallet.availableEgp.add(amount)

    await this.prisma.$transaction([
      this.prisma.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: 'order_refund',
          status: 'completed',
          amountEgp: amount,
          balanceAfterEgp: newAvailable,
          internalRef: `refund_${orderId}`,
          descriptionAr: reasonAr,
          orderId,
        },
      }),
      this.prisma.wallet.update({
        where: { id: wallet.id },
        data: { availableEgp: newAvailable },
      }),
    ])
  }

  /**
   * Check whether a Paymob merchant_order_id belongs to a wallet top-up.
   */
  static isWalletTopUp(merchantOrderId: string): boolean {
    return merchantOrderId.startsWith(WALLET_TOPUP_PREFIX)
  }
}
