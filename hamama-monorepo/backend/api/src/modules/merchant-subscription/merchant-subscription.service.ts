/**
 * MerchantSubscriptionService — Story 8.2: Subscription Tier Display & Feature Comparison
 *                                Story 8.4: 7-Day Trial Expiry Alert & Subscription Gate
 *
 * Business logic:
 *  - getMerchantSubscription: returns current tier + renewal info + tier comparison table
 *                             + isExpired / gateReason / trialWarningState (8.4)
 *  - checkSubscriptionAccess: throws ForbiddenException when trial is expired (8.4)
 *  - initiateUpgrade: creates a Paymob payment for the premium subscription
 *  - handleUpgradeWebhook: processes Paymob callback, upgrades tier to premium
 *  - adminUpdateTier: allows an admin to manually set any tier (auditable)
 */
import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { PaymobService } from '../payments/paymob.service'
import { validatePaymobHmac } from '../payments/utils/hmac-validator'
import { PAYMOB_CONFIG } from '../payments/paymob.config'
import type {
  MerchantSubscriptionTier,
  TierDetails,
  MerchantSubscriptionResponse,
  SubscriptionUpgradeInitResponse,
} from '@hamama/shared-types'

// ─── Tier Config (static) ─────────────────────────────────────────────────────

/** Monthly price in EGP for the premium tier */
const PREMIUM_PRICE_EGP =
  parseInt(process.env['SUBSCRIPTION_PREMIUM_PRICE_EGP'] ?? '299', 10)

/** Trial period in days */
const TRIAL_DAYS = 7

export const TIER_DETAILS: TierDetails[] = [
  {
    tier: 'trial',
    labelAr: 'تجريبي 7 أيام',
    productLimit: 20,
    commissionRatePct: 15,
    priorityListing: false,
    priceEGP: 0,
  },
  {
    tier: 'basic',
    labelAr: 'أساسي',
    productLimit: 50,
    commissionRatePct: 12,
    priorityListing: false,
    priceEGP: null,
  },
  {
    tier: 'premium',
    labelAr: 'بريميوم',
    productLimit: null,
    commissionRatePct: 8,
    priorityListing: true,
    priceEGP: PREMIUM_PRICE_EGP,
  },
]

// ─── Paymob subscription integration ID ──────────────────────────────────────

const SUBSCRIPTION_INTEGRATION_ID =
  process.env['PAYMOB_SUBSCRIPTION_INTEGRATION_ID'] ??
  PAYMOB_CONFIG.vodafoneIntegrationId

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class MerchantSubscriptionService {
  private readonly logger = new Logger(MerchantSubscriptionService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly paymob: PaymobService,
  ) {}

  // ── Internal helpers ───────────────────────────────────────────────────────

  /**
   * Resolve the Merchant row from a Firebase UID.
   * Throws NotFoundException when no record is found.
   */
  private async resolveMerchant(userUid: string) {
    const merchant = await this.prisma.merchant.findFirst({
      where: { user: { id: userUid } },
      select: {
        id: true,
        subscriptionTier: true,
        subscriptionStatus: true,
        trialStartedAt: true,
        subscriptionExpiresAt: true,
      },
    })
    if (!merchant) {
      throw new NotFoundException({
        message: 'Merchant not found',
        code: 'MERCHANT_NOT_FOUND',
      })
    }
    return merchant
  }

  /**
   * Compute how many days remain until expiry (rounded up).
   * Returns null when no expiry is relevant (e.g. basic with no expiry date).
   */
  private computeDaysRemaining(
    tier: MerchantSubscriptionTier,
    trialStartedAt: Date,
    subscriptionExpiresAt: Date | null,
  ): number | null {
    const nowMs = Date.now()

    if (tier === 'trial') {
      const expiryMs = trialStartedAt.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000
      const diffMs = expiryMs - nowMs
      return diffMs > 0 ? Math.ceil(diffMs / (24 * 60 * 60 * 1000)) : 0
    }

    if (subscriptionExpiresAt) {
      const diffMs = subscriptionExpiresAt.getTime() - nowMs
      return diffMs > 0 ? Math.ceil(diffMs / (24 * 60 * 60 * 1000)) : 0
    }

    return null
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Story 8.4 AC3/AC6 — Guard used by merchant-orders endpoints.
   *
   * Throws ForbiddenException with code SUBSCRIPTION_REQUIRED when the
   * merchant's trial has expired and they have no active subscription.
   * Called before returning order data so expired merchants cannot see orders.
   *
   * Order assignment behaviour (AC6): orders are created for the neighbourhood
   * and remain in the system; expired merchants are prevented from viewing them
   * here. This keeps the customer/driver flow unaffected.
   */
  async checkSubscriptionAccess(userUid: string): Promise<void> {
    const merchant = await this.prisma.merchant.findFirst({
      where: { user: { id: userUid } },
      select: {
        subscriptionTier: true,
        subscriptionStatus: true,
        trialStartedAt: true,
      },
    })
    if (!merchant) return // handled by MerchantGuard upstream

    const tier = merchant.subscriptionTier as MerchantSubscriptionTier
    const daysRemaining = this.computeDaysRemaining(tier, merchant.trialStartedAt, null)

    const isExpired =
      merchant.subscriptionStatus === 'expired' ||
      (tier === 'trial' && daysRemaining !== null && daysRemaining <= 0)

    if (isExpired) {
      throw new ForbiddenException({
        message: 'الاشتراك منتهي — يرجى الاشتراك للاستمرار في استقبال الأوردرات',
        code: 'SUBSCRIPTION_REQUIRED',
      })
    }
  }

  /**
   * Returns the merchant's current subscription tier, renewal info, and tier
   * comparison table.
   *
   * AC1: current tier highlighted with renewal/trial date.
   * AC2: comparison table with product limit, commission rate, priority listing.
   * AC3: canUpgrade true for trial/basic merchants.
   * AC5: admin tier changes reflected on refresh.
   * Story 8.4 AC1-5: isExpired, gateReason, trialWarningState computed here.
   */
  async getMerchantSubscription(userUid: string): Promise<MerchantSubscriptionResponse> {
    const merchant = await this.resolveMerchant(userUid)

    const tier = merchant.subscriptionTier as MerchantSubscriptionTier
    const daysRemaining = this.computeDaysRemaining(
      tier,
      merchant.trialStartedAt,
      merchant.subscriptionExpiresAt,
    )

    // ── Story 8.4: expiry and warning fields ──────────────────────────────────
    const isExpired =
      merchant.subscriptionStatus === 'expired' ||
      (tier === 'trial' && daysRemaining !== null && daysRemaining <= 0)

    let gateReason: MerchantSubscriptionResponse['gateReason'] = null
    if (isExpired) {
      gateReason = tier === 'trial' ? 'trial_expired' : 'subscription_expired'
    }

    let trialWarningState: MerchantSubscriptionResponse['trialWarningState'] = 'none'
    if (tier === 'trial' && daysRemaining !== null && !isExpired) {
      if (daysRemaining <= 1) {
        trialWarningState = 'red'
      } else if (daysRemaining <= 3) {
        trialWarningState = 'yellow'
      }
    }

    return {
      merchantId: merchant.id,
      currentTier: tier,
      status: merchant.subscriptionStatus as 'active' | 'expired' | 'cancelled',
      trialStartedAt: merchant.trialStartedAt.toISOString(),
      subscriptionExpiresAt: merchant.subscriptionExpiresAt?.toISOString() ?? null,
      daysRemaining,
      isExpired,
      gateReason,
      trialWarningState,
      tiers: TIER_DETAILS,
      canUpgrade: tier === 'trial' || tier === 'basic',
    }
  }

  /**
   * Initiates a Paymob payment flow for the premium subscription upgrade.
   *
   * AC4: Returns payment token so the client can open the Paymob payment sheet.
   */
  async initiateUpgrade(userUid: string): Promise<SubscriptionUpgradeInitResponse> {
    const merchant = await this.resolveMerchant(userUid)

    if (merchant.subscriptionTier === 'premium' && merchant.subscriptionStatus === 'active') {
      throw new BadRequestException({
        message: 'الاشتراك في البريميوم فعّال بالفعل',
        code: 'ALREADY_PREMIUM',
      })
    }

    // Build a deterministic merchant_order_id for idempotency
    const subscriptionRef = `sub_${merchant.id}_${Date.now()}`
    const amountCents = PREMIUM_PRICE_EGP * 100

    // Step 1 — authenticate with Paymob
    const authToken = await this.paymob.authenticate()

    // Step 2 — register order
    const paymobOrderId = await this.paymob.registerOrder(
      authToken,
      amountCents,
      subscriptionRef,
    )

    // Step 3 — request payment key
    const paymentToken = await this.paymob.requestPaymentKey(
      authToken,
      paymobOrderId,
      amountCents,
      SUBSCRIPTION_INTEGRATION_ID,
      {
        // Billing data — anonymous placeholders satisfy Paymob's required fields
        first_name: 'Merchant',
        last_name: 'Hamama',
        email: 'merchant@hamama.app',
        phone_number: 'N/A',
        apartment: 'N/A',
        floor: 'N/A',
        street: 'N/A',
        building: 'N/A',
        postal_code: 'N/A',
        city: 'Cairo',
        country: 'EG',
        state: 'Cairo',
      },
    )

    this.logger.log(
      `Subscription upgrade initiated for merchant ${merchant.id} — ref ${subscriptionRef}`,
    )

    return {
      paymentToken,
      redirectUrl: null, // Card-based integration; client uses SDK
      subscriptionRef,
    }
  }

  /**
   * Handles the Paymob webhook for subscription payments.
   *
   * Validates HMAC, checks that the merchant_order_id is a subscription ref
   * (prefixed with "sub_"), and upgrades the merchant tier to premium.
   *
   * AC4: Handles success, failure, retry, and pending activation states.
   */
  async handleUpgradeWebhook(
    body: Record<string, unknown>,
    hmac: string,
  ): Promise<void> {
    // HMAC validation — same approach as PaymentsService
    const isValid = validatePaymobHmac(body, hmac)
    if (!isValid) {
      this.logger.warn('Subscription webhook HMAC validation failed')
      return // Silently ignore to prevent enumeration
    }

    const obj = body['obj'] as Record<string, unknown> | undefined
    if (!obj) return

    const success = obj['success'] as boolean | undefined
    const pending = obj['pending'] as boolean | undefined
    const merchantOrderId = obj['merchant_order_id'] as string | undefined

    if (!merchantOrderId || !merchantOrderId.startsWith('sub_')) return

    // Extract merchantId from sub_{merchantId}_{timestamp}
    const parts = merchantOrderId.split('_')
    // parts: ['sub', merchantId-segment1, ...uuidParts, timestamp]
    // UUID is 5 segments joined by '-'; reconstruct merchantId
    // ref format: sub_<uuid>_<timestamp> where uuid has 5 hex groups
    // e.g. sub_123e4567-e89b-12d3-a456-426614174000_1714200000000
    // After 'sub_', next 36 chars = UUID
    const afterSub = merchantOrderId.slice(4) // remove 'sub_'
    const merchantId = afterSub.slice(0, 36)  // UUID is always 36 chars

    if (!merchantId) return

    if (success === true && !pending) {
      // Activate premium subscription — set expiry to 30 days from now
      const now = new Date()
      const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)

      try {
        await this.prisma.$transaction(async (tx) => {
          const merchant = await tx.merchant.findUnique({
            where: { id: merchantId },
            select: { id: true, subscriptionTier: true },
          })
          if (!merchant) return

          await tx.merchant.update({
            where: { id: merchantId },
            data: {
              subscriptionTier: 'premium',
              subscriptionStatus: 'active',
              subscriptionExpiresAt: expiresAt,
            },
          })

          await tx.merchantSubscriptionAuditLog.create({
            data: {
              merchantId,
              previousTier: merchant.subscriptionTier,
              newTier: 'premium',
              changedBy: null, // system — Paymob webhook
              reason: 'paymob_payment',
            },
          })
        })

        this.logger.log(
          `Merchant ${merchantId} upgraded to premium via Paymob — expires ${expiresAt.toISOString()}`,
        )
      } catch (err) {
        this.logger.error(
          `Failed to upgrade merchant ${merchantId} to premium: ${String(err)}`,
        )
      }
    } else if (success === false) {
      this.logger.log(
        `Subscription payment failed for merchant ${merchantId} — ref ${merchantOrderId}`,
      )
      // No state change on failure — merchant stays on current tier
    }
    // pending = true: no action; wait for a follow-up webhook
  }

  /**
   * Admin manually updates a merchant's subscription tier.
   *
   * AC5: Changes are auditable.
   */
  async adminUpdateTier(
    merchantId: string,
    newTier: MerchantSubscriptionTier,
    adminUserId: string,
  ): Promise<void> {
    const merchant = await this.prisma.merchant.findUnique({
      where: { id: merchantId },
      select: { id: true, subscriptionTier: true },
    })

    if (!merchant) {
      throw new NotFoundException({
        message: 'المحل غير موجود',
        code: 'MERCHANT_NOT_FOUND',
      })
    }

    const expiresAt =
      newTier === 'premium'
        ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        : null

    await this.prisma.$transaction(async (tx) => {
      await tx.merchant.update({
        where: { id: merchantId },
        data: {
          subscriptionTier: newTier,
          subscriptionStatus: 'active',
          subscriptionExpiresAt: expiresAt,
        },
      })

      await tx.merchantSubscriptionAuditLog.create({
        data: {
          merchantId,
          previousTier: merchant.subscriptionTier,
          newTier,
          changedBy: adminUserId,
          reason: 'admin_manual',
        },
      })
    })

    this.logger.log(
      `Admin ${adminUserId} updated merchant ${merchantId} tier: ${merchant.subscriptionTier} → ${newTier}`,
    )
  }
}
