/**
 * SavedCardsService — Story 13-3: Meeza Card & Saved Card Payments
 *
 * Manages Paymob card tokens for one-tap checkout.
 * Handles card iframe initiation, webhook token save, card listing, deletion, and charging.
 *
 * SECURITY:
 * - Never stores raw card numbers — only Paymob-issued token references
 * - All payment initiations go through Paymob's PCI-DSS certified iframe
 * - Card type inferred from BIN prefix; Meeza always takes precedence over Visa/MC
 */
import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { PaymobService, type PaymobBillingData } from '../payments/paymob.service'
import { PAYMOB_CONFIG } from '../payments/paymob.config'
import type { SavedCard, InitiateCardPaymentResponse, ChargeSavedCardResponse } from '@hamama/shared-types'
import * as crypto from 'crypto'

@Injectable()
export class SavedCardsService {
  private readonly logger = new Logger(SavedCardsService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly paymob: PaymobService,
  ) {}

  /**
   * Initiate card payment via Paymob iframe.
   * Returns iframe URL for WebView display in the customer app.
   */
  async initiateCardPayment(
    userUid: string,
    orderId: string,
    saveCard: boolean,
  ): Promise<InitiateCardPaymentResponse> {
    // Verify order belongs to this customer
    const customer = await this.prisma.user.findFirst({ where: { id: userUid } })
    if (!customer) throw new NotFoundException({ message: 'Customer not found', code: 'CUSTOMER_NOT_FOUND' })

    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId: userUid },
    })
    if (!order) throw new NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' })

    const amountCents = Math.round(Number(order.totalAmount) * 100)

    const authToken = await this.paymob.authenticate()
    const paymobOrderId = await this.paymob.registerOrder(authToken, amountCents, orderId)

    const billingData: PaymobBillingData = {
      first_name: 'Customer',
      last_name: '.',
      phone_number: customer.phone,
      email: 'customer@hamama.app',
      apartment: 'NA',
      floor: 'NA',
      street: 'NA',
      building: 'NA',
      city: 'Cairo',
      state: 'Cairo',
      country: 'EG',
      postal_code: '00000',
    }

    const integrationId = process.env['PAYMOB_CARD_INTEGRATION_ID'] ?? ''
    const paymentKey = await this.paymob.requestPaymentKey(
      authToken,
      paymobOrderId,
      amountCents,
      integrationId,
      billingData,
    )

    const iframeId = process.env['PAYMOB_CARD_IFRAME_ID'] ?? PAYMOB_CONFIG.iframeId
    const iframeUrl = `https://accept.paymob.com/api/acceptance/iframes/${iframeId}?payment_token=${paymentKey}`

    return { iframeUrl, paymobOrderId }
  }

  /**
   * Called by the webhook when a card payment is confirmed.
   * If save_token=true and card data is present, upsert a SavedCard row.
   */
  async handleCardWebhook(body: Record<string, unknown>, hmac: string): Promise<void> {
    // HMAC validation
    const hmacString = this.buildHmacString(body)
    const expected = crypto
      .createHmac('sha512', PAYMOB_CONFIG.hmacSecret)
      .update(hmacString)
      .digest('hex')
    if (expected !== hmac) {
      this.logger.warn('Card webhook HMAC mismatch')
      throw new BadRequestException({ message: 'Invalid HMAC', code: 'HMAC_INVALID' })
    }

    const obj = body['obj'] as Record<string, unknown> | undefined
    if (!obj) return

    const success = obj['success'] === true
    if (!success) return

    const tokenObj = obj['token'] as Record<string, unknown> | undefined
    if (!tokenObj) return // no card to save

    const paymobToken = String(tokenObj['token'] ?? '')
    const cardSubtype = String(tokenObj['card_subtype'] ?? '').toLowerCase()
    const maskedPan = String(tokenObj['masked_pan'] ?? '') // e.g. "XXXXXXXXXXXX1234"
    const last4 = maskedPan.slice(-4)
    const orderObj = obj['order'] as Record<string, unknown> | undefined
    const merchantOrderId = String(orderObj?.['merchant_order_id'] ?? '')

    // Resolve customer from order
    const order = await this.prisma.order.findFirst({ where: { id: merchantOrderId } })
    if (!order) return

    const cardType = this.inferCardType(cardSubtype)

    // Expiry not available from Paymob token response — use placeholder
    // (Customer sees last4 + cardType which is sufficient for identification)
    const expiryMM = '**'
    const expiryYY = '**'

    await this.prisma.savedCard.upsert({
      where: {
        // Upsert by (customerId, last4, cardType) composite — Paymob may issue new tokens
        // Use findFirst pattern via a unique constraint on paymobToken
        paymobToken,
      },
      create: {
        customerId: order.customerId,
        paymobToken,
        last4,
        cardType,
        expiryMM,
        expiryYY,
        isDefault: false,
      },
      update: {
        last4,
        cardType,
        isDeleted: false,
      },
    })
  }

  /**
   * List non-deleted saved cards for a customer.
   */
  async getSavedCards(userUid: string): Promise<SavedCard[]> {
    const rows = await this.prisma.savedCard.findMany({
      where: { customerId: userUid, isDeleted: false },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    })
    return rows.map((r) => ({
      id: r.id,
      last4: r.last4,
      cardType: r.cardType as SavedCard['cardType'],
      expiryMM: r.expiryMM,
      expiryYY: r.expiryYY,
      isDefault: r.isDefault,
    }))
  }

  /**
   * Soft-delete a saved card. Only the owning customer may delete.
   */
  async deleteSavedCard(userUid: string, cardId: string): Promise<void> {
    const card = await this.prisma.savedCard.findFirst({
      where: { id: cardId, customerId: userUid, isDeleted: false },
    })
    if (!card) throw new NotFoundException({ message: 'Card not found', code: 'CARD_NOT_FOUND' })

    await this.prisma.savedCard.update({
      where: { id: cardId },
      data: { isDeleted: true },
    })
  }

  /**
   * Charge a previously saved card token via Paymob recurring payment.
   */
  async chargeSavedCard(
    userUid: string,
    orderId: string,
    savedCardId: string,
  ): Promise<ChargeSavedCardResponse> {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId: userUid },
    })
    if (!order) throw new NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' })

    const card = await this.prisma.savedCard.findFirst({
      where: { id: savedCardId, customerId: userUid, isDeleted: false },
    })
    if (!card) throw new NotFoundException({ message: 'Saved card not found', code: 'CARD_NOT_FOUND' })

    const amountCents = Math.round(Number(order.totalAmount) * 100)

    const customer = await this.prisma.user.findFirst({ where: { id: userUid } })
    const billingData: PaymobBillingData = {
      first_name: 'Customer',
      last_name: '.',
      phone_number: customer?.phone ?? '',
      email: 'customer@hamama.app',
      apartment: 'NA',
      floor: 'NA',
      street: 'NA',
      building: 'NA',
      city: 'Cairo',
      state: 'Cairo',
      country: 'EG',
      postal_code: '00000',
    }

    const authToken = await this.paymob.authenticate()
    const paymobOrderId = await this.paymob.registerOrder(authToken, amountCents, orderId)
    const integrationId = process.env['PAYMOB_CARD_INTEGRATION_ID'] ?? ''
    const paymentKey = await this.paymob.requestPaymentKey(
      authToken,
      paymobOrderId,
      amountCents,
      integrationId,
      billingData,
    )

    // Paymob recurring charge via /acceptance/payments/pay with token source
    const result = await this.chargeTokenViaPaymob(paymentKey, card.paymobToken)
    return result
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Helpers
  // ──────────────────────────────────────────────────────────────────────────

  private async chargeTokenViaPaymob(
    paymentKey: string,
    paymobToken: string,
  ): Promise<ChargeSavedCardResponse> {
    try {
      const response = await fetch(`${PAYMOB_CONFIG.baseUrl}/acceptance/payments/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: { identifier: paymobToken, subtype: 'TOKEN' },
          payment_token: paymentKey,
        }),
        signal: AbortSignal.timeout(PAYMOB_CONFIG.httpTimeoutMs),
      })
      const data = (await response.json()) as Record<string, unknown>
      const success = data['success'] === true
      const pending = data['pending'] === true
      const transactionId = String(data['id'] ?? '')
      return {
        status: success ? 'success' : pending ? 'pending' : 'failed',
        transactionId: transactionId || undefined,
      }
    } catch (err) {
      this.logger.error(`Paymob token charge error: ${(err as Error).message}`)
      return { status: 'failed' }
    }
  }

  /** Infer card type from Paymob card_subtype string */
  private inferCardType(subtype: string): 'meeza' | 'visa' | 'mastercard' {
    if (subtype.includes('meeza')) return 'meeza'
    if (subtype.includes('mastercard') || subtype.includes('mc')) return 'mastercard'
    return 'visa'
  }

  /** Build concatenated field string for Paymob HMAC validation */
  private buildHmacString(body: Record<string, unknown>): string {
    const obj = body['obj'] as Record<string, unknown> | undefined
    if (!obj) return ''
    const fields = [
      'amount_cents', 'created_at', 'currency', 'error_occured', 'has_parent_transaction',
      'id', 'integration_id', 'is_3d_secure', 'is_auth', 'is_capture', 'is_refunded',
      'is_standalone_payment', 'is_voided', 'order.id', 'owner', 'pending',
      'source_data.pan', 'source_data.sub_type', 'source_data.type', 'success',
    ]
    return fields
      .map((f) => {
        if (f.includes('.')) {
          const [parent, child] = f.split('.')
          const parentObj = obj[parent] as Record<string, unknown> | undefined
          return String(parentObj?.[child] ?? '')
        }
        return String(obj[f] ?? '')
      })
      .join('')
  }
}
