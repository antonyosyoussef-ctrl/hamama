/**
 * MerchantAnalyticsService — Story 13-2: Merchant Analytics Dashboard
 *
 * Provides:
 *   - getAnalytics(merchantUid, days): daily revenue, peak hours, top products,
 *     delta vs prior period.
 *
 * All aggregations run only on delivered orders for the authenticated merchant.
 * Results are cached in Redis for 5 minutes to avoid hammering PostgreSQL.
 */
import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { RedisService } from '../redis/redis.service'
import type {
  AnalyticsPeriodDays,
  MerchantAnalyticsSummary,
  DailyRevenue,
  PeakHourSlot,
  TopProduct,
} from '@hamama/shared-types'

const CACHE_TTL = 300 // 5 minutes

type RawDailyRevenue = { date: string; revenue_egp: string; orders: string }
type RawPeakHour = { hour: number; day_of_week: number; avg_orders: string }
type RawTopProduct = { product_name: string; order_count: string; revenue_egp: string }

@Injectable()
export class MerchantAnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private async resolveMerchantId(userUid: string): Promise<string> {
    const merchant = await this.prisma.merchant.findFirst({
      where: { user: { id: userUid } },
      select: { id: true },
    })
    if (!merchant) {
      throw new NotFoundException({ message: 'Merchant not found', code: 'MERCHANT_NOT_FOUND' })
    }
    return merchant.id
  }

  async getAnalytics(
    userUid: string,
    days: AnalyticsPeriodDays,
  ): Promise<MerchantAnalyticsSummary> {
    const merchantId = await this.resolveMerchantId(userUid)
    const cacheKey = `merchant_analytics:${merchantId}:${days}`

    const cached = await this.redis.get(cacheKey)
    if (cached) {
      return JSON.parse(cached) as MerchantAnalyticsSummary
    }

    const result = await this.computeAnalytics(merchantId, days)

    await this.redis.set(cacheKey, JSON.stringify(result), CACHE_TTL)
    return result
  }

  private async computeAnalytics(
    merchantId: string,
    days: AnalyticsPeriodDays,
  ): Promise<MerchantAnalyticsSummary> {
    const now = new Date()
    const periodStart = new Date(now)
    periodStart.setDate(periodStart.getDate() - days)
    const prevPeriodStart = new Date(periodStart)
    prevPeriodStart.setDate(prevPeriodStart.getDate() - days)

    // ── Daily revenue ────────────────────────────────────────────────────────
    const dailyRaw = await this.prisma.$queryRaw<RawDailyRevenue[]>`
      SELECT
        TO_CHAR(DATE_TRUNC('day', o.created_at), 'YYYY-MM-DD') AS date,
        COALESCE(SUM(oi.price * oi.quantity), 0)::text          AS revenue_egp,
        COUNT(DISTINCT o.id)::text                              AS orders
      FROM orders o
      INNER JOIN order_items oi ON oi.order_id = o.id
      INNER JOIN products p ON p.id = oi.product_id
      WHERE p.merchant_id = ${merchantId}::uuid
        AND o.status = 'delivered'
        AND o.created_at >= ${periodStart}
      GROUP BY DATE_TRUNC('day', o.created_at)
      ORDER BY DATE_TRUNC('day', o.created_at) ASC
    `

    const dailyRevenue: DailyRevenue[] = dailyRaw.map((r) => ({
      date: r.date,
      revenueEgp: parseFloat(r.revenue_egp),
      orders: parseInt(r.orders, 10),
    }))

    // ── Total revenue for current + prior period ─────────────────────────────
    const currentTotal = dailyRevenue.reduce((sum, d) => sum + d.revenueEgp, 0)

    const prevRaw = await this.prisma.$queryRaw<[{ revenue_egp: string }]>`
      SELECT COALESCE(SUM(oi.price * oi.quantity), 0)::text AS revenue_egp
      FROM orders o
      INNER JOIN order_items oi ON oi.order_id = o.id
      INNER JOIN products p ON p.id = oi.product_id
      WHERE p.merchant_id = ${merchantId}::uuid
        AND o.status = 'delivered'
        AND o.created_at >= ${prevPeriodStart}
        AND o.created_at < ${periodStart}
    `
    const prevTotal = parseFloat(prevRaw[0]?.revenue_egp ?? '0')
    const deltaRevenuePct =
      prevTotal > 0 ? Math.round(((currentTotal - prevTotal) / prevTotal) * 100) : null

    // ── Peak hours heatmap ────────────────────────────────────────────────────
    const peakRaw = await this.prisma.$queryRaw<RawPeakHour[]>`
      SELECT
        EXTRACT(HOUR FROM o.created_at)::int       AS hour,
        EXTRACT(DOW  FROM o.created_at)::int       AS day_of_week,
        AVG(daily_count)::text                     AS avg_orders
      FROM (
        SELECT
          DATE_TRUNC('day', o.created_at)           AS day,
          EXTRACT(HOUR FROM o.created_at)::int       AS hour,
          EXTRACT(DOW  FROM o.created_at)::int       AS day_of_week,
          COUNT(DISTINCT o.id)                       AS daily_count
        FROM orders o
        INNER JOIN order_items oi ON oi.order_id = o.id
        INNER JOIN products p     ON p.id = oi.product_id
        WHERE p.merchant_id = ${merchantId}::uuid
          AND o.status = 'delivered'
          AND o.created_at >= ${periodStart}
        GROUP BY DATE_TRUNC('day', o.created_at), EXTRACT(HOUR FROM o.created_at), EXTRACT(DOW FROM o.created_at)
      ) subq
      GROUP BY hour, day_of_week
      ORDER BY day_of_week, hour
    `
    const peakHours: PeakHourSlot[] = peakRaw.map((r) => ({
      hour: r.hour,
      dayOfWeek: r.day_of_week,
      avgOrders: parseFloat(r.avg_orders),
    }))

    // ── Top 10 products ───────────────────────────────────────────────────────
    const topRaw = await this.prisma.$queryRaw<RawTopProduct[]>`
      SELECT
        p.name_ar                              AS product_name,
        COUNT(oi.id)::text                     AS order_count,
        COALESCE(SUM(oi.price * oi.quantity), 0)::text AS revenue_egp
      FROM order_items oi
      INNER JOIN products p   ON p.id = oi.product_id
      INNER JOIN orders o     ON o.id = oi.order_id
      WHERE p.merchant_id = ${merchantId}::uuid
        AND o.status = 'delivered'
        AND o.created_at >= ${periodStart}
      GROUP BY p.id, p.name_ar
      ORDER BY COUNT(oi.id) DESC
      LIMIT 10
    `
    const topProducts: TopProduct[] = topRaw.map((r) => ({
      productName: r.product_name,
      orderCount: parseInt(r.order_count, 10),
      revenueEgp: parseFloat(r.revenue_egp),
    }))

    return {
      periodDays: days,
      totalRevenueEgp: currentTotal,
      totalOrders: dailyRevenue.reduce((sum, d) => sum + d.orders, 0),
      deltaRevenuePct,
      dailyRevenue,
      peakHours,
      topProducts,
    }
  }
}
