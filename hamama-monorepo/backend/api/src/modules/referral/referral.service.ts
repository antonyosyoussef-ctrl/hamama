/**
 * ReferralService — Story 7.3: Referral Link Generation & Auto-Apply
 *
 * Responsibilities:
 *  - Generate / retrieve a customer's unique referral code (8 uppercase alphanumeric).
 *  - Apply a referral code to a newly registered user (server-authoritative).
 *  - Apply the 15 EGP referral discount during first-order checkout.
 *  - Credit the referrer reward after the referred user's first order is delivered.
 *  - List earned rewards for the referrer.
 *
 * Abuse prevention:
 *  - No self-referral.
 *  - Existing users cannot be attributed.
 *  - One referral attribution per new user (@unique in DB).
 *  - Discount applied only on the first non-cancelled order.
 *  - Reward credited only once per attribution.
 */
import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common'
import * as crypto from 'crypto'
import { PrismaService } from '../../prisma/prisma.service'
import { FcmService } from '../fcm/fcm.service'
import type { ApplyReferralDto } from './dto/apply-referral.dto'
import type {
  ReferralCodeResponse,
  ApplyReferralResponse,
  ReferralRewardsResponse,
} from '@hamama/shared-types'

/** Referral discount applied on the referred user's first order (EGP) */
export const REFERRAL_DISCOUNT_EGP = 15

/** Reward credited to the referrer after first order delivered (EGP) */
export const REFERRAL_REWARD_EGP = 15

/** Deep-link scheme used for the share URL */
const APP_SCHEME = 'hamama-customer'

@Injectable()
export class ReferralService {
  private readonly logger = new Logger(ReferralService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcmService: FcmService,
  ) {}

  // ── Get or create referral code ───────────────────────────────────────────

  /**
   * Return existing referral code or create one for the customer.
   * Idempotent — safe to call multiple times.
   */
  async getOrCreateCode(referrerId: string): Promise<ReferralCodeResponse> {
    let record = await this.prisma.referralCode.findUnique({
      where: { referrerId },
    })

    if (!record) {
      const code = await this.generateUniqueCode()
      record = await this.prisma.referralCode.create({
        data: { referrerId, code },
      })
    }

    return {
      code: record.code,
      shareUrl: `${APP_SCHEME}://ref/${record.code}`,
    }
  }

  // ── Apply referral code (server-authoritative attribution) ─────────────────

  /**
   * Attribute a referral code to a newly registered user.
   * Called after OTP registration completes.
   *
   * Rules enforced:
   *   1. Code must exist.
   *   2. No self-referral.
   *   3. User must be new (no previous non-cancelled orders).
   *   4. User must not already have an attribution.
   */
  async applyReferral(
    dto: ApplyReferralDto,
    referredUserId: string,
  ): Promise<ApplyReferralResponse> {
    const referralCode = await this.prisma.referralCode.findUnique({
      where: { code: dto.code },
    })

    if (!referralCode) {
      throw new NotFoundException({
        message: 'كود الدعوة غير موجود أو منتهي الصلاحية',
        code: 'REFERRAL_CODE_NOT_FOUND',
      })
    }

    // Abuse: no self-referral
    if (referralCode.referrerId === referredUserId) {
      throw new BadRequestException({
        message: 'لا يمكن استخدام كود دعوتك الشخصي',
        code: 'REFERRAL_SELF_REFERRAL',
      })
    }

    // Abuse: referred user must be new (no prior delivered/accepted orders)
    const priorOrderCount = await this.prisma.order.count({
      where: {
        customerId: referredUserId,
        status: { not: 'cancelled' },
      },
    })
    if (priorOrderCount > 0) {
      throw new BadRequestException({
        message: 'هذا الكود خاص بالمستخدمين الجدد فقط',
        code: 'REFERRAL_EXISTING_USER',
      })
    }

    // Idempotent — check for existing attribution
    const existing = await this.prisma.referralAttribution.findUnique({
      where: { referredUserId },
    })
    if (existing) {
      // Already attributed — return success silently (idempotent)
      return { applied: true, referrerId: referralCode.referrerId }
    }

    // Create attribution record inside a transaction (prevents race condition with unique constraint)
    try {
      await this.prisma.referralAttribution.create({
        data: {
          referralCodeId: referralCode.id,
          referredUserId,
          status: 'attributed',
        },
      })
    } catch (err: unknown) {
      // Unique constraint violation — concurrent apply for same user; treat as success
      const isUniqueViolation =
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code: string }).code === 'P2002'
      if (!isUniqueViolation) throw err
    }

    return { applied: true, referrerId: referralCode.referrerId }
  }

  // ── Lookup referral discount for checkout ─────────────────────────────────

  /**
   * Check whether this customer has an unspent referral attribution.
   * Returns the discount amount (EGP) if eligible, otherwise 0.
   *
   * Called from OrdersService.createOrder inside the transaction.
   */
  async getCheckoutDiscount(customerId: string): Promise<number> {
    const attribution = await this.prisma.referralAttribution.findUnique({
      where: { referredUserId: customerId },
    })
    if (!attribution || attribution.status !== 'attributed') {
      return 0
    }
    return REFERRAL_DISCOUNT_EGP
  }

  /**
   * Mark the attribution as discount_applied and store the orderId.
   * Must be called INSIDE the order-creation transaction via the tx parameter.
   */
  async markDiscountApplied(
    referredUserId: string,
    orderId: string,
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
  ): Promise<void> {
    await tx.referralAttribution.update({
      where: { referredUserId },
      data: { status: 'discount_applied', discountOrderId: orderId },
    })
  }

  // ── Credit referrer reward after delivery ────────────────────────────────

  /**
   * Called after an order transitions to 'delivered'.
   * Checks whether this order was a referral discount order, then credits the reward.
   * Fire-and-forget — failures are logged, never thrown.
   */
  async maybeCrediteReferralReward(orderId: string): Promise<void> {
    try {
      const attribution = await this.prisma.referralAttribution.findFirst({
        where: { discountOrderId: orderId, status: 'discount_applied' },
        include: {
          referralCode: { include: { referrer: { select: { id: true, fcmToken: true } } } },
        },
      })

      if (!attribution) return

      // Already rewarded guard (idempotent)
      const alreadyRewarded = await this.prisma.referralReward.findUnique({
        where: { attributionId: attribution.id },
      })
      if (alreadyRewarded) return

      const referrerId = attribution.referralCode.referrerId
      const fcmToken = attribution.referralCode.referrer.fcmToken

      // Create reward record + update attribution status in a transaction
      await this.prisma.$transaction(async (tx) => {
        await tx.referralReward.create({
          data: {
            referrerId,
            attributionId: attribution.id,
            amountEGP: REFERRAL_REWARD_EGP,
          },
        })
        await tx.referralAttribution.update({
          where: { id: attribution.id },
          data: { status: 'reward_credited' },
        })
      })

      // Push notification to referrer — fire-and-forget
      await this.fcmService.sendToToken(
        fcmToken,
        'مكافأة دعوة!',
        `صديقك استلم أول طلب — حصلت على ${REFERRAL_REWARD_EGP} ج.م مكافأة`,
        { screen: 'referral' },
      )
    } catch (err) {
      this.logger.error('Failed to credit referral reward', err)
    }
  }

  // ── Rewards history ───────────────────────────────────────────────────────

  async getRewards(referrerId: string): Promise<ReferralRewardsResponse> {
    const rewards = await this.prisma.referralReward.findMany({
      where: { referrerId },
      orderBy: { createdAt: 'desc' },
    })

    const totalEarned = rewards.reduce((sum, r) => sum + Number(r.amountEGP), 0)

    return {
      totalEarned,
      rewards: rewards.map((r) => ({
        id: r.id,
        amountEGP: Number(r.amountEGP),
        creditedAt: r.createdAt.toISOString(),
      })),
    }
  }

  // ── Internal helpers ───────────────────────────────────────────────────────

  /** Generate a collision-resistant 8-char uppercase alphanumeric referral code */
  private async generateUniqueCode(): Promise<string> {
    const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // no confusable chars (0/O, 1/I)

    for (let attempt = 0; attempt < 10; attempt++) {
      const bytes = crypto.randomBytes(8)
      const code = Array.from(bytes)
        .map((b) => CHARS[b % CHARS.length])
        .join('')
        .slice(0, 8)

      const exists = await this.prisma.referralCode.findUnique({ where: { code } })
      if (!exists) return code
    }

    // Extremely unlikely — fall back to longer code
    return crypto.randomBytes(5).toString('hex').toUpperCase()
  }
}
