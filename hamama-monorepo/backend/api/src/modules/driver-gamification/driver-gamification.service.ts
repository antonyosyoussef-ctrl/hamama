/**
 * DriverGamificationService — Story 14-2: Driver Earnings Challenges & Bonuses
 *
 * Manages driver challenge definitions and per-period progress tracking.
 *
 * Key design decisions:
 *  - Periods: daily = midnight EET (UTC+2), weekly = Mon 00:00 EET – Sun 23:59 EET
 *  - evaluateChallenges() is fire-and-forget; never in critical delivery path
 *  - @@unique([driverId, challengeId, periodStart]) prevents duplicate progress rows
 *  - ON_TIME_THRESHOLD_MINUTES = 45 (delivery accepted → delivered)
 */
import { Injectable, Logger } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type {
  DriverChallengesSummary,
  DriverChallengeProgress,
  DriverChallengeDefinition,
  AdminDriverChallengeRow,
} from '@hamama/shared-types'

/** A delivery is "on time" if delivered within this many minutes of acceptance */
export const ON_TIME_THRESHOLD_MINUTES = 45

/** UTC offset for Egypt Eastern European Time (EET = UTC+2, no DST in winter / UTC+3 EEST summer; use +2 for simplicity) */
const EET_OFFSET_HOURS = 2

/**
 * Get the start of today in EET (midnight) as a UTC Date.
 */
function getDailyPeriodStart(now: Date = new Date()): Date {
  const eetNow = new Date(now.getTime() + EET_OFFSET_HOURS * 60 * 60 * 1000)
  const midnight = new Date(
    Date.UTC(eetNow.getUTCFullYear(), eetNow.getUTCMonth(), eetNow.getUTCDate()),
  )
  return new Date(midnight.getTime() - EET_OFFSET_HOURS * 60 * 60 * 1000)
}

/**
 * Get the start of the current ISO week (Monday) in EET as a UTC Date.
 */
function getWeeklyPeriodStart(now: Date = new Date()): Date {
  const dailyStart = getDailyPeriodStart(now)
  const eetDay = new Date(dailyStart.getTime() + EET_OFFSET_HOURS * 60 * 60 * 1000)
  // getUTCDay(): 0=Sun, 1=Mon…6=Sat; days since Monday
  const dayOfWeek = eetDay.getUTCDay()
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
  return new Date(dailyStart.getTime() - daysSinceMonday * 24 * 60 * 60 * 1000)
}

function getDailyPeriodEnd(periodStart: Date): Date {
  return new Date(periodStart.getTime() + 24 * 60 * 60 * 1000 - 1)
}

function getWeeklyPeriodEnd(periodStart: Date): Date {
  return new Date(periodStart.getTime() + 7 * 24 * 60 * 60 * 1000 - 1)
}

@Injectable()
export class DriverGamificationService {
  private readonly logger = new Logger(DriverGamificationService.name)

  constructor(private readonly prisma: PrismaService) {}

  // ─── Public: GET /driver/challenges ──────────────────────────────────────────

  /**
   * Return the current driver's challenge summary.
   * Auto-creates progress rows for any active challenges that don't yet have one
   * for the current period.
   */
  async getDriverChallenges(driverId: string): Promise<DriverChallengesSummary> {
    const now = new Date()
    const dailyStart = getDailyPeriodStart(now)
    const weeklyStart = getWeeklyPeriodStart(now)

    // Fetch the driver's city (for city-scoped challenge filtering) — best-effort
    let cityId: string | null = null
    try {
      const driver = await this.prisma.driver.findUniqueOrThrow({
        where: { id: driverId },
        select: { neighborhoodId: true, neighborhood: { select: { cityId: true } } },
      })
      cityId = (driver.neighborhood as any)?.cityId ?? null
    } catch {
      // cityId column may not exist in DB yet — fall back to global challenges only
    }

    // Load all active challenge definitions visible to this driver
    const definitions = await this.prisma.driverChallengeDefinition.findMany({
      where: {
        isActive: true,
        OR: [{ cityId: null }, ...(cityId ? [{ cityId }] : [])],
      },
    })

    // Ensure progress rows exist for the current period
    await this.ensureProgressRows(driverId, definitions, dailyStart, weeklyStart)

    // Fetch all progress rows for current daily + weekly periods
    const progressRows = await this.prisma.driverChallengeProgress.findMany({
      where: {
        driverId,
        periodStart: { in: [dailyStart, weeklyStart] },
      },
      include: { challenge: true },
    })

    const daily: DriverChallengeProgress[] = []
    const weekly: DriverChallengeProgress[] = []
    let pendingBonusEgp = 0

    for (const row of progressRows) {
      const item: DriverChallengeProgress = {
        challengeId: row.challengeId,
        titleAr: row.challenge.titleAr,
        descriptionAr: row.challenge.descriptionAr,
        period: row.challenge.period as 'daily' | 'weekly',
        type: row.challenge.type as any,
        currentValue: row.currentValue,
        targetValue: row.challenge.targetValue,
        bonusEgp: Number(row.challenge.bonusEgp),
        completed: row.completed,
        bonusCredited: row.bonusCredited,
        periodStart: row.periodStart.toISOString(),
        periodEnd: row.periodEnd.toISOString(),
      }

      if (row.challenge.period === 'daily') {
        daily.push(item)
      } else {
        weekly.push(item)
      }

      if (row.completed && !row.bonusCredited) {
        pendingBonusEgp += Number(row.challenge.bonusEgp)
      }
    }

    return { daily, weekly, pendingBonusEgp }
  }

  // ─── Internal: evaluateChallenges ────────────────────────────────────────────

  /**
   * Evaluate and update all active challenge progress for a driver after a delivery.
   *
   * Called fire-and-forget from OrdersService after status → delivered.
   * NEVER awaited in the critical path.
   *
   * @param driverId  - Driver.id (Prisma UUID)
   * @param orderId   - The just-delivered Order.id (used for on_time check)
   */
  async evaluateChallenges(driverId: string, orderId: string): Promise<void> {
    const now = new Date()
    const dailyStart = getDailyPeriodStart(now)
    const weeklyStart = getWeeklyPeriodStart(now)

    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: { neighborhoodId: true, neighborhood: { select: { cityId: true } } },
    })
    if (!driver) return

    let cityId: string | null = null
    try {
      cityId = (driver.neighborhood as any)?.cityId ?? null
    } catch {
      // cityId column may not exist in DB yet
    }

    const definitions = await this.prisma.driverChallengeDefinition.findMany({
      where: {
        isActive: true,
        OR: [{ cityId: null }, ...(cityId ? [{ cityId }] : [])],
      },
    })

    await this.ensureProgressRows(driverId, definitions, dailyStart, weeklyStart)

    // Gather metrics needed across challenge types
    const [deliveredOrder, recentRatings] = await Promise.all([
      this.prisma.order.findUnique({
        where: { id: orderId },
        select: { acceptedAt: true, deliveredAt: true },
      }),
      this.prisma.orderRating.findMany({
        where: { driverId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { driverRating: true },
      }),
    ])

    const isOnTime =
      deliveredOrder?.acceptedAt && deliveredOrder?.deliveredAt
        ? (deliveredOrder.deliveredAt.getTime() - deliveredOrder.acceptedAt.getTime()) /
            60000 <
          ON_TIME_THRESHOLD_MINUTES
        : false

    const ratingStreakCount =
      recentRatings.length >= 5 &&
      recentRatings.every((r) => r.driverRating !== null && Number(r.driverRating) === 5)
        ? 5
        : recentRatings.filter((r) => r.driverRating !== null && Number(r.driverRating) === 5).length

    // Update progress rows for each period
    for (const periodStart of [dailyStart, weeklyStart]) {
      const period = periodStart === dailyStart ? 'daily' : 'weekly'

      for (const def of definitions.filter((d) => d.period === period)) {
        const existing = await this.prisma.driverChallengeProgress.findUnique({
          where: {
            uq_driver_challenge_period: {
              driverId,
              challengeId: def.id,
              periodStart,
            },
          },
        })
        if (!existing || existing.completed) continue

        let increment = 0
        if (def.type === 'delivery_count') {
          increment = 1
        } else if (def.type === 'on_time_streak') {
          increment = isOnTime ? 1 : 0
        } else if (def.type === 'rating_streak') {
          // rating_streak: track count of consecutive 5-star deliveries up to target
          increment = ratingStreakCount > existing.currentValue ? 1 : 0
        }

        if (increment === 0) continue

        const newValue = existing.currentValue + increment
        const completed = newValue >= def.targetValue

        await this.prisma.driverChallengeProgress.update({
          where: { id: existing.id },
          data: {
            currentValue: newValue,
            completed,
            updatedAt: now,
          },
        })

        if (completed) {
          this.logger.log(
            `Driver ${driverId} completed challenge "${def.titleAr}" (${def.id}) — bonus ${def.bonusEgp} EGP`,
          )
        }
      }
    }
  }

  // ─── Internal: calculatePendingBonus ────────────────────────────────────────

  /**
   * Sum all completed, un-credited challenge bonuses for a driver.
   * Used by the cashout flow to add bonus to cashout amount.
   */
  async calculatePendingBonus(driverId: string): Promise<number> {
    const rows = await this.prisma.driverChallengeProgress.findMany({
      where: { driverId, completed: true, bonusCredited: false },
      include: { challenge: { select: { bonusEgp: true } } },
    })
    return rows.reduce((sum, r) => sum + Number(r.challenge.bonusEgp), 0)
  }

  /**
   * Mark all completed, un-credited progress rows as credited.
   * MUST be called inside the cashout $transaction.
   */
  async markBonusCredited(driverId: string, tx: any): Promise<void> {
    await tx.driverChallengeProgress.updateMany({
      where: { driverId, completed: true, bonusCredited: false },
      data: { bonusCredited: true, updatedAt: new Date() },
    })
  }

  // ─── Admin endpoints ─────────────────────────────────────────────────────────

  async listAdminChallenges(): Promise<AdminDriverChallengeRow[]> {
    const defs = await this.prisma.driverChallengeDefinition.findMany({
      orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }],
    })

    const rows = await Promise.all(
      defs.map(async (def) => {
        const [activeProgressCount, completedCount] = await Promise.all([
          this.prisma.driverChallengeProgress.count({
            where: { challengeId: def.id, completed: false },
          }),
          this.prisma.driverChallengeProgress.count({
            where: { challengeId: def.id, completed: true },
          }),
        ])
        return {
          id: def.id,
          titleAr: def.titleAr,
          descriptionAr: def.descriptionAr,
          period: def.period as 'daily' | 'weekly',
          type: def.type as any,
          targetValue: def.targetValue,
          bonusEgp: Number(def.bonusEgp),
          cityId: def.cityId ?? null,
          isActive: def.isActive,
          activeProgressCount,
          completedCount,
        }
      }),
    )
    return rows
  }

  async deactivateChallenge(challengeId: string): Promise<DriverChallengeDefinition> {
    const updated = await this.prisma.driverChallengeDefinition.update({
      where: { id: challengeId },
      data: { isActive: false },
    })
    return {
      id: updated.id,
      titleAr: updated.titleAr,
      descriptionAr: updated.descriptionAr,
      period: updated.period as 'daily' | 'weekly',
      type: updated.type as any,
      targetValue: updated.targetValue,
      bonusEgp: Number(updated.bonusEgp),
      cityId: updated.cityId ?? null,
      isActive: updated.isActive,
    }
  }

  // ─── Private helpers ─────────────────────────────────────────────────────────

  private async ensureProgressRows(
    driverId: string,
    definitions: Array<{ id: string; period: string; cityId: string | null }>,
    dailyStart: Date,
    weeklyStart: Date,
  ): Promise<void> {
    for (const def of definitions) {
      const periodStart = def.period === 'daily' ? dailyStart : weeklyStart
      const periodEnd =
        def.period === 'daily'
          ? getDailyPeriodEnd(dailyStart)
          : getWeeklyPeriodEnd(weeklyStart)

      try {
        await this.prisma.driverChallengeProgress.upsert({
          where: {
            uq_driver_challenge_period: {
              driverId,
              challengeId: def.id,
              periodStart,
            },
          },
          create: {
            driverId,
            challengeId: def.id,
            periodStart,
            periodEnd,
          },
          update: {}, // already exists — no-op
        })
      } catch {
        // Concurrent upsert race — harmless, unique constraint will protect DB
      }
    }
  }
}
