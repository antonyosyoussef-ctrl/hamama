/**
 * CustomerSubscriptionService — Story 11.1: Hamama Plus Customer Subscription
 *
 * Business logic:
 *  - getSubscription: returns current status + plan details for a customer
 *  - initiateCheckout: creates a Paymob payment for 99 EGP/month
 *  - handleWebhook: processes Paymob callback, activates subscription on success
 *  - cancelSubscription: marks autoRenew = false (stays active until period end)
 *  - getActiveSubscription: internal helper used by OrdersService for discount checks
 *
 * Architecture Guardrails (from story Dev Notes):
 *  - Reuses existing PaymobService — no new Paymob integration created.
 *  - Discount logic lives in OrdersService, not here.
 *  - Integration ID: PAYMOB_SUBSCRIPTION_CUSTOMER_INTEGRATION_ID env var.
 */
import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { PaymobService } from '../payments/paymob.service'
import { validatePaymobHmac } from '../payments/utils/hmac-validator'
import { PAYMOB_CONFIG } from '../payments/paymob.config'
import type {
  CustomerSubscriptionResponse,
  CustomerSubscriptionCheckoutResponse,
  CustomerSubscriptionStatus,
} from '@hamama/shared-types'
import { HAMAMA_PLUS_PLAN } from '@hamama/shared-types'

// ─── Config ───────────────────────────────────────────────────────────────────

/** Integration ID for the Hamama Plus customer subscription plan */
const CUSTOMER_SUBSCRIPTION_INTEGRATION_ID =
  process.env['PAYMOB_SUBSCRIPTION_CUSTOMER_INTEGRATION_ID'] ??
  PAYMOB_CONFIG.vodafoneIntegrationId

/** Subscription period — 30 days */
const SUBSCRIPTION_PERIOD_DAYS = 30

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class CustomerSubscriptionService {
  private readonly logger = new Logger(CustomerSubscriptionService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly paymob: PaymobService,
  ) {}

  // ── Internal helpers ───────────────────────────────────────────────────────

  /**
   * Resolve the User row from a Firebase UID.
   * Throws NotFoundException when no record is found.
   */
  private async resolveUser(userUid: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userUid },
      select: { id: true, phone: true },
    })
    if (!user) {
      throw new NotFoundException({ message: 'User not found', code: 'USER_NOT_FOUND' })
    }
    return user
  }

  /**
   * Fetch current subscription record for the user (may be null).
   */
  private async findSubscription(userId: string) {
    return this.prisma.customerSubscription.findUnique({
      where: { userId },
    })
  }

  /**
   * Determine effective status from DB record.
   * A record with status='active' is treated as 'expired' if expiresAt is past.
   */
  private resolveStatus(sub: { status: string; expiresAt: Date } | null): CustomerSubscriptionStatus | null {
    if (!sub) return null
    if (sub.status === 'active' && sub.expiresAt <= new Date()) return 'expired'
    return sub.status as CustomerSubscriptionStatus
  }

  // ── Public methods ─────────────────────────────────────────────────────────

  /**
   * GET /api/v1/customer/subscription
   * Returns the current Hamama Plus subscription status + plan details.
   * AC1, AC2, AC6: plan info, badge renewal date, expired state.
   */
  async getSubscription(userUid: string): Promise<CustomerSubscriptionResponse> {
    const user = await this.resolveUser(userUid)
    const sub = await this.findSubscription(user.id)
    const status = this.resolveStatus(sub)
    const isActive = status === 'active'

    return {
      isActive,
      status,
      startedAt: sub?.startedAt.toISOString() ?? null,
      expiresAt: sub?.expiresAt.toISOString() ?? null,
      autoRenew: sub?.autoRenew ?? true,
      plan: HAMAMA_PLUS_PLAN,
    }
  }

  /**
   * POST /api/v1/customer/subscription/checkout
   * Initiates a Paymob payment for the Hamama Plus subscription (99 EGP/month).
   * AC5: Paymob checkout launches; on success webhook activates subscription.
   */
  async initiateCheckout(userUid: string): Promise<CustomerSubscriptionCheckoutResponse> {
    const user = await this.resolveUser(userUid)
    const sub = await this.findSubscription(user.id)
    const status = this.resolveStatus(sub)

    // Prevent double-subscription for active plans
    if (status === 'active') {
      throw new ConflictException({
        message: 'اشتراكك شغّال — مش محتاج تشترك تاني',
        code: 'SUBSCRIPTION_ALREADY_ACTIVE',
      })
    }

    // Paymob 3-step flow: authenticate → register order → request payment key
    const amountCents = HAMAMA_PLUS_PLAN.priceEGP * 100

    const authToken = await this.paymob.authenticate()
    const paymobOrderId = await this.paymob.registerOrder(
      authToken,
      amountCents,
      `hamama_plus_${user.id}_${Date.now()}`,
    )
    const paymentToken = await this.paymob.requestPaymentKey(
      authToken,
      paymobOrderId,
      amountCents,
      CUSTOMER_SUBSCRIPTION_INTEGRATION_ID,
      {
        first_name: 'Customer',
        last_name: '',
        email: 'customer@hamama.app',
        phone_number: user.phone,
        apartment: 'NA',
        floor: 'NA',
        street: 'NA',
        building: 'NA',
        shipping_method: 'PKG',
        postal_code: 'NA',
        city: 'Cairo',
        country: 'EG',
        state: 'Cairo',
      },
    )

    this.logger.log(`Hamama Plus checkout initiated for user ${user.id}`)

    return {
      paymentToken,
      redirectUrl: null, // Card-based integration; no redirect URL
    }
  }

  /**
   * POST /api/v1/customer/subscription/webhook
   * Paymob callback — activates subscription when payment succeeds.
   * AC5: Subscription activated immediately on success.
   * SECURITY: IP + HMAC double-validated (guards on controller).
   */
  async handleWebhook(
    body: Record<string, unknown>,
    hmacQuery: string,
  ): Promise<void> {
    // HMAC validation (defense-in-depth; PaymobIpGuard already ran)
    if (!validatePaymobHmac(body, hmacQuery)) {
      this.logger.warn('Customer subscription webhook HMAC validation failed')
      // Return silently — don't reveal security details to caller
      return
    }

    const obj = body['obj'] as Record<string, unknown> | undefined
    if (!obj) return

    const success = obj['success'] === true || obj['success'] === 'true'
    if (!success) {
      this.logger.log('Paymob customer subscription webhook: payment not successful — ignoring')
      return
    }

    const merchantOrderId = String(
      (obj['order'] as Record<string, unknown> | undefined)?.['merchant_order_id'] ?? '',
    )

    // Extract user ID from merchant_order_id format: hamama_plus_{userId}_{timestamp}
    const match = merchantOrderId.match(/^hamama_plus_([a-f0-9-]+)_\d+$/)
    if (!match) {
      this.logger.warn(`Customer subscription webhook: unrecognised merchant_order_id: ${merchantOrderId}`)
      return
    }
    const userId = match[1]
    const paymobTxId = String(obj['id'] ?? '')

    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + SUBSCRIPTION_PERIOD_DAYS)

    await this.prisma.customerSubscription.upsert({
      where: { userId },
      create: {
        userId,
        status: 'active',
        expiresAt,
        autoRenew: true,
        paymobTxId,
      },
      update: {
        status: 'active',
        startedAt: new Date(),
        expiresAt,
        autoRenew: true,
        paymobTxId,
        updatedAt: new Date(),
      },
    })

    this.logger.log(`Hamama Plus activated for user ${userId}, expires ${expiresAt.toISOString()}`)
  }

  /**
   * PATCH /api/v1/customer/subscription/cancel
   * Marks autoRenew = false. Subscription stays active until period end.
   * AC7: Confirmation dialog handled client-side; this is the server action.
   */
  async cancelSubscription(userUid: string): Promise<CustomerSubscriptionResponse> {
    const user = await this.resolveUser(userUid)
    const sub = await this.findSubscription(user.id)
    const status = this.resolveStatus(sub)

    if (!sub || status !== 'active') {
      throw new BadRequestException({
        message: 'مفيش اشتراك فعّال تقدر تلغيه',
        code: 'NO_ACTIVE_SUBSCRIPTION',
      })
    }

    const updated = await this.prisma.customerSubscription.update({
      where: { userId: user.id },
      data: { autoRenew: false, updatedAt: new Date() },
    })

    return {
      isActive: true, // Still active until expiresAt
      status: 'active',
      startedAt: updated.startedAt.toISOString(),
      expiresAt: updated.expiresAt.toISOString(),
      autoRenew: false,
      plan: HAMAMA_PLUS_PLAN,
    }
  }

  /**
   * Internal helper for OrdersService discount injection.
   * Returns the active subscription record or null.
   * Used to check delivery fee waiver and 10% discount eligibility.
   */
  async getActiveSubscription(userId: string): Promise<{ expiresAt: Date } | null> {
    const sub = await this.findSubscription(userId)
    const status = this.resolveStatus(sub)
    if (status === 'active' && sub) {
      return { expiresAt: sub.expiresAt }
    }
    return null
  }
}
