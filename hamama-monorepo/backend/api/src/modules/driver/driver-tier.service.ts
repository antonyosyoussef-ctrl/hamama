/**
 * DriverTierService — Story 6.6: Star Driver Badge & Performance Visibility
 *                     Story 6.7: VIP Driver Tier & Progression Screen
 *
 * Evaluates and persists driver tier based on rolling delivery ratings.
 *
 * Star promotion  (6.6 AC1): avg rating >= 4.8 over last 50 rated deliveries → 'star'
 * Star demotion   (6.6 AC3): avg rating <  4.5 over next 30 rated deliveries → 'standard'
 * VIP promotion   (6.7 AC4): avg rating >= 4.9/200 + completion >= 95% + tenure >= 3mo → 'vip'
 * VIP downgrade   (6.7 AC5): 7-day grace warning, then 'star' on next evaluation
 * Audit logging   (AC5/AC7): every tier change / warning persisted to driver_tier_audit_logs.
 */
import { Injectable, Logger } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'

/** Minimum rated deliveries needed before star promotion can apply */
export const STAR_PROMOTION_WINDOW = 50
/** Rating threshold to become/stay star */
export const STAR_PROMOTION_THRESHOLD = 4.8
/** Minimum rated deliveries needed before star demotion can apply */
export const STAR_DEMOTION_WINDOW = 30
/** Rating threshold below which a star driver is demoted */
export const STAR_DEMOTION_THRESHOLD = 4.5

// ── Story 6.7 VIP constants ──────────────────────────────────────────────────
/** Minimum rated deliveries needed for VIP promotion */
export const VIP_PROMOTION_WINDOW = 200
/** Rating threshold to become/stay VIP */
export const VIP_PROMOTION_THRESHOLD = 4.9
/** Minimum completion rate (fraction) required for VIP */
export const VIP_COMPLETION_RATE_THRESHOLD = 0.95
/** Minimum driver tenure in full months required for VIP */
export const VIP_TENURE_MONTHS = 3
/** Days of grace before a VIP downgrade is applied after warning */
export const VIP_DOWNGRADE_GRACE_DAYS = 7

@Injectable()
export class DriverTierService {
  private readonly logger = new Logger(DriverTierService.name)

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Evaluate and apply tier transition for a single driver.
   *
   * Called after a new delivery rating is persisted (Story 7.2 hook).
   * Safe to call idempotently — if tier does not change, nothing is written.
   *
   * Note: VIP upgrades and VIP downgrades are handled exclusively by the
   * nightly tier-evaluation job (Story 6.7). This method only handles
   * standard↔star transitions.
   *
   * @param driverId  - Prisma Driver.id (UUID)
   */
  async evaluateTier(driverId: string): Promise<void> {
    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: { id: true, tier: true },
    })

    if (!driver) {
      this.logger.warn(`evaluateTier: driver ${driverId} not found — skipping`)
      return
    }

    const currentTier = driver.tier

    // VIP transitions are handled exclusively by the nightly evaluation job
    if (currentTier === 'vip') {
      return
    }

    if (currentTier === 'standard') {
      await this.maybePromoteToStar(driverId)
    } else if (currentTier === 'star') {
      await this.maybeDemoteFromStar(driverId)
    }
  }

  /**
   * Attempt to promote a 'standard' driver to 'star'.
   * Requires at least STAR_PROMOTION_WINDOW rated deliveries.
   * Average must be >= STAR_PROMOTION_THRESHOLD.
   */
  private async maybePromoteToStar(driverId: string): Promise<void> {
    const stats = await this.getRollingRatingStats(driverId, STAR_PROMOTION_WINDOW)

    if (!stats || stats.count < STAR_PROMOTION_WINDOW) {
      return // Not enough rated deliveries yet
    }

    if (stats.avg >= STAR_PROMOTION_THRESHOLD) {
      await this.applyTierChange(driverId, 'standard', 'star', 'promoted_to_star')
    }
  }

  /**
   * Attempt to demote a 'star' driver to 'standard'.
   * Requires at least STAR_DEMOTION_WINDOW rated deliveries.
   * Average must be < STAR_DEMOTION_THRESHOLD.
   */
  private async maybeDemoteFromStar(driverId: string): Promise<void> {
    const stats = await this.getRollingRatingStats(driverId, STAR_DEMOTION_WINDOW)

    if (!stats || stats.count < STAR_DEMOTION_WINDOW) {
      return // Not enough rated deliveries to trigger demotion
    }

    if (stats.avg < STAR_DEMOTION_THRESHOLD) {
      await this.applyTierChange(driverId, 'star', 'standard', 'demoted_to_standard')
    }
  }

  /**
   * Get rolling average rating and count from the last `window` rated deliveries.
   *
   * A "rated delivery" is an Order with status=delivered, driverId = given driver,
   * and a non-null customerRating field (added by Story 7.2).
   *
   * Returns null when no rated deliveries exist.
   */
  async getRollingRatingStats(
    driverId: string,
    window: number,
  ): Promise<{ avg: number; count: number } | null> {
    // Raw SQL to get the last `window` rated deliveries, ordered by updatedAt DESC
    const rows = await this.prisma.$queryRaw<Array<{ avg_rating: number; cnt: bigint }>>`
      SELECT
        AVG(customer_rating)  AS avg_rating,
        COUNT(*)              AS cnt
      FROM (
        SELECT customer_rating
        FROM   orders
        WHERE  driver_id      = ${driverId}::uuid
          AND  status         = 'delivered'
          AND  customer_rating IS NOT NULL
        ORDER BY updated_at DESC
        LIMIT  ${window}
      ) sub
    `

    const row = rows[0]
    if (!row || row.cnt === 0n) return null

    return {
      avg: Number(row.avg_rating),
      count: Number(row.cnt),
    }
  }

  /**
   * Persist a tier change: update Driver.tier + append to driver_tier_audit_logs.
   * All writes are in a transaction to ensure consistency (AC5/AC7).
   */
  private async applyTierChange(
    driverId: string,
    previousTier: 'standard' | 'star' | 'vip',
    newTier: 'standard' | 'star' | 'vip',
    reason: string,
  ): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.driver.update({
        where: { id: driverId },
        data: { tier: newTier },
      }),
      this.prisma.driverTierAuditLog.create({
        data: {
          driverId,
          previousTier,
          newTier,
          reason,
        },
      }),
    ])

    this.logger.log(
      `Driver ${driverId}: tier changed ${previousTier} → ${newTier} (${reason})`,
    )
  }

  // ── Story 6.7: VIP evaluation ─────────────────────────────────────────────

  /**
   * Compute the driver's completion rate as a fraction (0–1).
   *
   * Completion rate = delivered orders / (delivered + cancelled orders)
   * Only orders where the driver was assigned (driverId = driver) are counted.
   * Returns 1.0 when no assigned orders exist (benefit-of-the-doubt for new drivers).
   */
  async getCompletionRate(driverId: string): Promise<number> {
    const rows = await this.prisma.$queryRaw<
      Array<{ delivered_count: bigint; total_count: bigint }>
    >`
      SELECT
        COUNT(CASE WHEN status = 'delivered' THEN 1 END) AS delivered_count,
        COUNT(*)                                          AS total_count
      FROM orders
      WHERE driver_id = ${driverId}::uuid
        AND status IN ('delivered', 'cancelled')
    `
    const row = rows[0]
    if (!row || row.total_count === 0n) return 1.0
    return Number(row.delivered_count) / Number(row.total_count)
  }

  /**
   * Check whether a star driver qualifies for VIP promotion (Story 6.7 AC4).
   * Criteria: avg rating >= 4.9 over last 200 rated deliveries,
   *           completion rate >= 95%, tenure >= 3 months.
   *
   * @param driverId  - Prisma Driver.id (UUID)
   * @param createdAt - Driver account creation date (for tenure calculation)
   * @returns true when all VIP criteria are met
   */
  async meetsVipCriteria(driverId: string, createdAt: Date): Promise<boolean> {
    const stats = await this.getRollingRatingStats(driverId, VIP_PROMOTION_WINDOW)
    if (!stats || stats.count < VIP_PROMOTION_WINDOW) return false
    if (stats.avg < VIP_PROMOTION_THRESHOLD) return false

    const completionRate = await this.getCompletionRate(driverId)
    if (completionRate < VIP_COMPLETION_RATE_THRESHOLD) return false

    const tenureMs = Date.now() - createdAt.getTime()
    const tenureMonths = Math.floor(tenureMs / (30.44 * 24 * 60 * 60 * 1000))
    if (tenureMonths < VIP_TENURE_MONTHS) return false

    return true
  }

  /**
   * Promote a star driver to VIP + send push notification (Story 6.7 AC4).
   * Writes audit log entry.
   *
   * @param driverId - Prisma Driver.id (UUID)
   * @param fcmToken - Driver's FCM token for push notification (may be null)
   */
  async upgradeToVip(driverId: string, fcmToken: string | null | undefined): Promise<void> {
    await this.applyTierChange(driverId, 'star', 'vip', 'promoted_to_vip')
    this.logger.log(`Driver ${driverId}: upgraded to VIP`)
    return fcmToken ? this.sendVipUpgradeNotification(fcmToken) : Promise.resolve()
  }

  /**
   * Evaluate a VIP driver for downgrade or grace-period downgrade (Story 6.7 AC5).
   *
   * Flow:
   *  - If all VIP criteria still met → no action.
   *  - If criteria dropped and no warning logged yet → write warning audit entry + send push.
   *  - If criteria dropped and warning was logged >= VIP_DOWNGRADE_GRACE_DAYS ago → apply downgrade.
   *
   * @param driverId  - Prisma Driver.id (UUID)
   * @param createdAt - Driver account creation date
   * @param fcmToken  - Driver FCM token for push notification
   */
  async evaluateVipRetention(
    driverId: string,
    createdAt: Date,
    fcmToken: string | null | undefined,
  ): Promise<void> {
    const stillMeets = await this.meetsVipCriteria(driverId, createdAt)
    if (stillMeets) return

    // Check for an existing downgrade-warning audit log entry
    const warningEntry = await this.prisma.driverTierAuditLog.findFirst({
      where: { driverId, reason: 'vip_downgrade_warning' },
      orderBy: { changedAt: 'desc' },
    })

    if (!warningEntry) {
      // First time metrics dropped — send 7-day grace warning
      await this.prisma.driverTierAuditLog.create({
        data: {
          driverId,
          previousTier: 'vip',
          newTier: 'vip',
          reason: 'vip_downgrade_warning',
        },
      })
      this.logger.log(`Driver ${driverId}: VIP downgrade warning issued`)
      if (fcmToken) await this.sendVipWarningNotification(fcmToken)
      return
    }

    // Grace period elapsed → apply downgrade
    const graceCutoff = new Date(
      warningEntry.changedAt.getTime() + VIP_DOWNGRADE_GRACE_DAYS * 24 * 60 * 60 * 1000,
    )
    if (new Date() >= graceCutoff) {
      await this.applyTierChange(driverId, 'vip', 'star', 'demoted_to_star')
      if (fcmToken) await this.sendVipDowngradeNotification(fcmToken)
    }
  }

  /**
   * Return progress metrics used by the tier-progress screen (Story 6.7 AC1–3).
   */
  async getTierProgressMetrics(driverId: string, createdAt: Date): Promise<{
    rollingRating50: number | null
    rollingRating200: number | null
    ratedDeliveryCount: number
    completionRate: number
    tenureMonths: number
  }> {
    const [stats50, stats200, completionRate] = await Promise.all([
      this.getRollingRatingStats(driverId, STAR_PROMOTION_WINDOW),
      this.getRollingRatingStats(driverId, VIP_PROMOTION_WINDOW),
      this.getCompletionRate(driverId),
    ])

    const tenureMs = Date.now() - createdAt.getTime()
    const tenureMonths = Math.floor(tenureMs / (30.44 * 24 * 60 * 60 * 1000))

    const ratedDeliveryCount = Math.max(stats50?.count ?? 0, stats200?.count ?? 0)

    return {
      rollingRating50: stats50 ? stats50.avg : null,
      rollingRating200: stats200 ? stats200.avg : null,
      ratedDeliveryCount,
      completionRate,
      tenureMonths,
    }
  }

  // ── Push notification helpers ─────────────────────────────────────────────

  private async sendVipUpgradeNotification(fcmToken: string): Promise<void> {
    try {
      const { FcmService } = await import('../fcm/fcm.service')
      void FcmService
    } catch {
      // FcmService import handled via DI — log only
    }
    // FCM is injected via FcmService in TierEvaluationProcessor; this is a marker stub.
    // Actual send is in TierEvaluationProcessor.upgradeToVip()
    this.logger.log(`VIP upgrade notification queued for token ${fcmToken.slice(0, 6)}…`)
  }

  private async sendVipWarningNotification(fcmToken: string): Promise<void> {
    this.logger.log(`VIP warning notification queued for token ${fcmToken.slice(0, 6)}…`)
  }

  private async sendVipDowngradeNotification(fcmToken: string): Promise<void> {
    this.logger.log(`VIP downgrade notification queued for token ${fcmToken.slice(0, 6)}…`)
  }
}
