/**
 * AdminBiService — Story 13-5: Admin BI Reports
 *
 * Provides 4 analytics queries:
 *   - City KPI: revenue, orders, active users/merchants, avg delivery, cancellation rate
 *   - Retention cohorts: week 1/4/8 retention by signup month
 *   - Driver payouts: earnings breakdown per driver for a period
 *   - Neighborhood funnel: impressions → orders → conversion rate
 */
import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type {
  CityKpiSummary,
  RetentionCohortRow,
  DriverPayoutRow,
  NeighborhoodFunnel,
  MerchantBiSummary,
  MerchantBiDetail,
  MerchantDeliveryFeeSummaryRow,
  DeliveryFeeSettlementRow,
  SettleMerchantDeliveryFeesResponse,
} from '@hamama/shared-types'

@Injectable()
export class AdminBiService {
  constructor(private readonly prisma: PrismaService) {}

  async getCityKpi(cityId: string, days: number): Promise<CityKpiSummary> {
    const city = await this.prisma.city.findFirst({ where: { id: cityId } })
    if (!city) throw new NotFoundException({ message: 'City not found', code: 'CITY_NOT_FOUND' })

    const since = new Date(Date.now() - days * 86400000)

    const [kpiRaw] = await this.prisma.$queryRaw<{
      total_orders: bigint
      total_revenue: string
      active_customers: bigint
      cancellation_count: bigint
      avg_delivery_minutes: string | null
    }[]>`
      SELECT
        COUNT(o.id)                                         AS total_orders,
        COALESCE(SUM(o.total_amount), 0)::text             AS total_revenue,
        COUNT(DISTINCT o.customer_id)                       AS active_customers,
        COUNT(o.id) FILTER (WHERE o.status = 'cancelled')  AS cancellation_count,
        AVG(EXTRACT(EPOCH FROM (o.updated_at - o.created_at)) / 60.0)
          FILTER (WHERE o.status = 'delivered')::text       AS avg_delivery_minutes
      FROM orders o
      JOIN neighborhoods n ON n.id = o.neighborhood_id
      WHERE n.city_id = ${cityId}::uuid
        AND o.created_at >= ${since}
    `

    const [merchantRaw] = await this.prisma.$queryRaw<{ active_merchants: bigint }[]>`
      SELECT COUNT(DISTINCT oi.merchant_id) AS active_merchants
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      JOIN neighborhoods n ON n.id = o.neighborhood_id
      WHERE n.city_id = ${cityId}::uuid
        AND o.created_at >= ${since}
        AND o.status != 'cancelled'
    `

    const totalOrders = Number(kpiRaw?.total_orders ?? 0)
    const cancellationCount = Number(kpiRaw?.cancellation_count ?? 0)
    const cancellationRatePct =
      totalOrders > 0 ? Math.round((cancellationCount / totalOrders) * 100) : 0

    return {
      cityId,
      cityName: city.nameAr,
      periodDays: days,
      totalOrders,
      totalRevenueEgp: parseFloat(kpiRaw?.total_revenue ?? '0'),
      activeCustomers: Number(kpiRaw?.active_customers ?? 0),
      activeMerchants: Number(merchantRaw?.active_merchants ?? 0),
      avgDeliveryMinutes: Math.round(parseFloat(kpiRaw?.avg_delivery_minutes ?? '0')),
      cancellationRatePct,
    }
  }

  async getRetentionCohorts(cityId: string): Promise<RetentionCohortRow[]> {
    // Check city exists
    const city = await this.prisma.city.findFirst({ where: { id: cityId } })
    if (!city) throw new NotFoundException({ message: 'City not found', code: 'CITY_NOT_FOUND' })

    const cohorts = await this.prisma.$queryRaw<{
      cohort_month: string
      cohort_size: bigint
      week1_count: bigint
      week4_count: bigint
      week8_count: bigint
    }[]>`
      WITH cohort_base AS (
        SELECT
          u.id,
          TO_CHAR(DATE_TRUNC('month', u.created_at), 'YYYY-MM') AS cohort_month,
          u.created_at AS cohort_start
        FROM users u
        JOIN neighborhoods n ON n.id = u.neighborhood_id
        WHERE n.city_id = ${cityId}::uuid
          AND u.role = 'customer'
      ),
      order_activity AS (
        SELECT o.customer_id, o.created_at
        FROM orders o
        WHERE o.status != 'cancelled'
      )
      SELECT
        cb.cohort_month,
        COUNT(DISTINCT cb.id)                                                         AS cohort_size,
        COUNT(DISTINCT cb.id) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM order_activity oa
            WHERE oa.customer_id = cb.id
              AND oa.created_at BETWEEN cb.cohort_start + INTERVAL '1 day'
                                    AND cb.cohort_start + INTERVAL '7 days'
          )
        ) AS week1_count,
        COUNT(DISTINCT cb.id) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM order_activity oa
            WHERE oa.customer_id = cb.id
              AND oa.created_at BETWEEN cb.cohort_start + INTERVAL '22 days'
                                    AND cb.cohort_start + INTERVAL '28 days'
          )
        ) AS week4_count,
        COUNT(DISTINCT cb.id) FILTER (
          WHERE EXISTS (
            SELECT 1 FROM order_activity oa
            WHERE oa.customer_id = cb.id
              AND oa.created_at BETWEEN cb.cohort_start + INTERVAL '50 days'
                                    AND cb.cohort_start + INTERVAL '56 days'
          )
        ) AS week8_count
      FROM cohort_base cb
      GROUP BY cb.cohort_month
      ORDER BY cb.cohort_month DESC
      LIMIT 12
    `

    return cohorts.map((c) => {
      const size = Number(c.cohort_size)
      const pct = (count: bigint) =>
        size > 0 ? Math.round((Number(count) / size) * 100) : 0
      return {
        cohortMonth: c.cohort_month,
        cohortSize: size,
        week1RetentionPct: pct(c.week1_count),
        week4RetentionPct: pct(c.week4_count),
        week8RetentionPct: pct(c.week8_count),
      }
    })
  }

  async getDriverPayouts(cityId: string, days: number): Promise<DriverPayoutRow[]> {
    const city = await this.prisma.city.findFirst({ where: { id: cityId } })
    if (!city) throw new NotFoundException({ message: 'City not found', code: 'CITY_NOT_FOUND' })

    const since = new Date(Date.now() - days * 86400000)
    const until = new Date()

    const payouts = await this.prisma.$queryRaw<{
      driver_id: string
      driver_name: string
      total_orders: bigint
      total_earned: string
      bonus_total: string
    }[]>`
      SELECT
        d.id                                    AS driver_id,
        u.phone                                 AS driver_name,
        COUNT(o.id)                             AS total_orders,
        COALESCE(SUM(o.delivery_fee), 0)::text  AS total_earned,
        '0'::text                               AS bonus_total
      FROM drivers d
      JOIN users u ON u.id = d.user_id
      JOIN neighborhoods n ON n.id = u.neighborhood_id
      JOIN orders o ON o.driver_id = d.id
        AND o.created_at >= ${since}
        AND o.status = 'delivered'
      WHERE n.city_id = ${cityId}::uuid
      GROUP BY d.id, u.phone
      ORDER BY total_earned DESC
    `

    return payouts.map((p) => ({
      driverId: p.driver_id,
      driverName: p.driver_name,
      totalOrders: Number(p.total_orders),
      totalEarnedEgp: parseFloat(p.total_earned),
      bonusEgp: parseFloat(p.bonus_total),
      periodStart: since.toISOString().slice(0, 10),
      periodEnd: until.toISOString().slice(0, 10),
    }))
  }

  async getNeighborhoodFunnel(neighborhoodId: string): Promise<NeighborhoodFunnel> {
    const neighborhood = await this.prisma.neighborhood.findFirst({
      where: { id: neighborhoodId },
    })
    if (!neighborhood)
      throw new NotFoundException({ message: 'Neighborhood not found', code: 'NEIGHBORHOOD_NOT_FOUND' })

    // "Impressions" = distinct customers who placed at least 1 order in this neighborhood
    // (Approximate proxy; real impression data would require analytics tracking)
    const [funnelRaw] = await this.prisma.$queryRaw<{
      impressions: bigint
      orders: bigint
    }[]>`
      SELECT
        COUNT(DISTINCT o.customer_id)          AS impressions,
        COUNT(o.id) FILTER (WHERE o.status != 'cancelled') AS orders
      FROM orders o
      WHERE o.neighborhood_id = ${neighborhoodId}::uuid
    `

    const impressions = Number(funnelRaw?.impressions ?? 0)
    const orders = Number(funnelRaw?.orders ?? 0)
    const conversionRatePct =
      impressions > 0 ? Math.round((orders / impressions) * 100) : 0

    return {
      neighborhoodId,
      neighborhoodName: neighborhood.displayNameAr,
      impressions,
      orders,
      conversionRatePct,
    }
  }

  // ── Merchant BI — Story 15-1 ───────────────────────────────────────────────

  async getMerchantsSummary(): Promise<MerchantBiSummary[]> {
    const rows = await this.prisma.$queryRaw<{
      merchant_id: string
      merchant_name: string
      neighborhood_id: string
      neighborhood_name: string
      subscription_tier: string
      is_active: boolean
      total_orders: bigint
      total_revenue: string
      cancellation_count: bigint
      total_products: bigint
      available_products: bigint
      wallet_balance: string
    }[]>`
      SELECT
        m.id                                                          AS merchant_id,
        m.name                                                        AS merchant_name,
        m.neighborhood_id,
        n.display_name_ar                                             AS neighborhood_name,
        m.subscription_tier,
        m.is_active,
        COUNT(DISTINCT oi.order_id)                                   AS total_orders,
        COALESCE(SUM(oi.unit_price * oi.quantity)
          FILTER (WHERE o.status != 'cancelled'), 0)::text            AS total_revenue,
        COUNT(DISTINCT oi.order_id) FILTER (WHERE o.status = 'cancelled') AS cancellation_count,
        COUNT(p.id)                                                   AS total_products,
        COUNT(p.id) FILTER (WHERE p.is_available = true)             AS available_products,
        m.wallet_balance_egp::text                                    AS wallet_balance
      FROM merchants m
      JOIN neighborhoods n ON n.id = m.neighborhood_id
      LEFT JOIN order_items oi ON oi.merchant_id = m.id
      LEFT JOIN orders o ON o.id = oi.order_id
      LEFT JOIN products p ON p.merchant_id = m.id
      WHERE m.is_hamama_operated = false
      GROUP BY m.id, m.name, m.neighborhood_id, n.display_name_ar, m.subscription_tier, m.is_active, m.wallet_balance_egp
      ORDER BY total_revenue DESC
    `

    return rows.map((r) => {
      const total = Number(r.total_orders)
      const cancelled = Number(r.cancellation_count)
      const rev = parseFloat(r.total_revenue)
      return {
        merchantId: r.merchant_id,
        merchantName: r.merchant_name,
        neighborhoodId: r.neighborhood_id,
        neighborhoodName: r.neighborhood_name,
        subscriptionTier: r.subscription_tier,
        isActive: r.is_active,
        totalOrders: total,
        totalRevenueEgp: rev,
        avgOrderValueEgp: total > 0 ? Math.round((rev / total) * 100) / 100 : 0,
        cancellationRatePct: total > 0 ? Math.round((cancelled / total) * 100) : 0,
        totalProducts: Number(r.total_products),
        availableProducts: Number(r.available_products),
        walletBalanceEgp: parseFloat(r.wallet_balance),
      }
    })
  }

  async getMerchantDetail(merchantId: string): Promise<MerchantBiDetail> {
    const merchant = await this.prisma.merchant.findUnique({
      where: { id: merchantId },
      select: {
        id: true,
        name: true,
        neighborhoodId: true,
        subscriptionTier: true,
        isActive: true,
        walletBalanceEGP: true,
        neighborhood: { select: { displayNameAr: true } },
      },
    })
    if (!merchant)
      throw new NotFoundException({ message: 'Merchant not found', code: 'MERCHANT_NOT_FOUND' })

    const [statsRaw] = await this.prisma.$queryRaw<{
      total_orders: bigint
      total_revenue: string
      cancellation_count: bigint
      total_products: bigint
      available_products: bigint
    }[]>`
      SELECT
        COUNT(DISTINCT oi.order_id)                                         AS total_orders,
        COALESCE(SUM(oi.unit_price * oi.quantity)
          FILTER (WHERE o.status != 'cancelled'), 0)::text                  AS total_revenue,
        COUNT(DISTINCT oi.order_id) FILTER (WHERE o.status = 'cancelled')   AS cancellation_count,
        (SELECT COUNT(*) FROM products pp WHERE pp.merchant_id = ${merchantId}::uuid)   AS total_products,
        (SELECT COUNT(*) FROM products pp WHERE pp.merchant_id = ${merchantId}::uuid AND pp.is_available = true) AS available_products
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE oi.merchant_id = ${merchantId}::uuid
    `

    const recentOrders = await this.prisma.order.findMany({
      where: { items: { some: { merchantId } } },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        status: true,
        totalAmount: true,
        createdAt: true,
      },
    })

    const total = Number(statsRaw?.total_orders ?? 0)
    const cancelled = Number(statsRaw?.cancellation_count ?? 0)
    const rev = parseFloat(statsRaw?.total_revenue ?? '0')

    return {
      merchantId: merchant.id,
      merchantName: merchant.name,
      neighborhoodId: merchant.neighborhoodId,
      neighborhoodName: merchant.neighborhood.displayNameAr,
      subscriptionTier: merchant.subscriptionTier,
      isActive: merchant.isActive,
      totalOrders: total,
      totalRevenueEgp: rev,
      avgOrderValueEgp: total > 0 ? Math.round((rev / total) * 100) / 100 : 0,
      cancellationRatePct: total > 0 ? Math.round((cancelled / total) * 100) : 0,
      totalProducts: Number(statsRaw?.total_products ?? 0),
      availableProducts: Number(statsRaw?.available_products ?? 0),
      walletBalanceEgp: Number(merchant.walletBalanceEGP),
      recentOrders: recentOrders.map((o) => ({
        orderId: o.id,
        status: o.status,
        totalAmount: Number(o.totalAmount),
        createdAt: o.createdAt.toISOString(),
      })),
    }
  }

  // ── Delivery Fee Reports — Story 15-3 ─────────────────────────────────────

  /** Summary: per-merchant delivery fee config + pending/settled totals. */
  async getDeliveryFeeSummary(): Promise<MerchantDeliveryFeeSummaryRow[]> {
    const rows = await this.prisma.$queryRaw<{
      merchant_id: string
      merchant_name: string
      neighborhood_name: string
      delivery_fee_type: string
      delivery_fee_value: string
      total_orders_with_fee: bigint
      total_delivery_fees: string
      pending_settlement: string
      settled: string
    }[]>`
      SELECT
        m.id                                                AS merchant_id,
        m.name                                              AS merchant_name,
        n.display_name_ar                                   AS neighborhood_name,
        m.delivery_fee_type,
        m.delivery_fee_value::text                          AS delivery_fee_value,
        COUNT(s.id)                                         AS total_orders_with_fee,
        COALESCE(SUM(s.delivery_fee_egp), 0)::text          AS total_delivery_fees,
        COALESCE(SUM(s.delivery_fee_egp) FILTER (WHERE s.settled_at IS NULL), 0)::text     AS pending_settlement,
        COALESCE(SUM(s.delivery_fee_egp) FILTER (WHERE s.settled_at IS NOT NULL), 0)::text AS settled
      FROM merchants m
      JOIN neighborhoods n ON n.id = m.neighborhood_id
      LEFT JOIN merchant_delivery_settlements s ON s.merchant_id = m.id
      WHERE m.is_hamama_operated = false
      GROUP BY m.id, m.name, n.display_name_ar, m.delivery_fee_type, m.delivery_fee_value
      ORDER BY pending_settlement DESC
    `
    return rows.map((r) => ({
      merchantId: r.merchant_id,
      merchantName: r.merchant_name,
      neighborhoodName: r.neighborhood_name,
      deliveryFeeType: r.delivery_fee_type as 'flat' | 'percent',
      deliveryFeeValue: parseFloat(r.delivery_fee_value),
      totalOrdersWithFee: Number(r.total_orders_with_fee),
      totalDeliveryFeesEgp: parseFloat(r.total_delivery_fees),
      pendingSettlementEgp: parseFloat(r.pending_settlement),
      settledEgp: parseFloat(r.settled),
    }))
  }

  /** List settlement rows for a single merchant — optionally filtered by settled status. */
  async getMerchantSettlements(
    merchantId: string,
    settled?: boolean,
  ): Promise<DeliveryFeeSettlementRow[]> {
    const merchant = await this.prisma.merchant.findUnique({ where: { id: merchantId } })
    if (!merchant) throw new NotFoundException({ message: 'Merchant not found', code: 'MERCHANT_NOT_FOUND' })

    // Build settled filter SQL as plain string, safe because it's never user-supplied
    let rows: Array<{
      id: string; merchant_id: string; merchant_name: string; order_id: string
      order_created_at: Date; order_status: string; delivery_fee_egp: string
      settled_at: Date | null; settled_by_admin_id: string | null; created_at: Date
    }>

    if (settled === true) {
      rows = await this.prisma.$queryRaw`
        SELECT s.id, s.merchant_id, m.name AS merchant_name, s.order_id,
               o.created_at AS order_created_at, o.status AS order_status,
               s.delivery_fee_egp::text AS delivery_fee_egp,
               s.settled_at, s.settled_by_admin_id, s.created_at
        FROM merchant_delivery_settlements s
        JOIN merchants m ON m.id = s.merchant_id
        JOIN orders o    ON o.id = s.order_id
        WHERE s.merchant_id = ${merchantId}::uuid AND s.settled_at IS NOT NULL
        ORDER BY s.created_at DESC LIMIT 200`
    } else if (settled === false) {
      rows = await this.prisma.$queryRaw`
        SELECT s.id, s.merchant_id, m.name AS merchant_name, s.order_id,
               o.created_at AS order_created_at, o.status AS order_status,
               s.delivery_fee_egp::text AS delivery_fee_egp,
               s.settled_at, s.settled_by_admin_id, s.created_at
        FROM merchant_delivery_settlements s
        JOIN merchants m ON m.id = s.merchant_id
        JOIN orders o    ON o.id = s.order_id
        WHERE s.merchant_id = ${merchantId}::uuid AND s.settled_at IS NULL
        ORDER BY s.created_at DESC LIMIT 200`
    } else {
      rows = await this.prisma.$queryRaw`
        SELECT s.id, s.merchant_id, m.name AS merchant_name, s.order_id,
               o.created_at AS order_created_at, o.status AS order_status,
               s.delivery_fee_egp::text AS delivery_fee_egp,
               s.settled_at, s.settled_by_admin_id, s.created_at
        FROM merchant_delivery_settlements s
        JOIN merchants m ON m.id = s.merchant_id
        JOIN orders o    ON o.id = s.order_id
        WHERE s.merchant_id = ${merchantId}::uuid
        ORDER BY s.created_at DESC LIMIT 200`
    }

    return rows.map((r) => ({
      id: r.id,
      merchantId: r.merchant_id,
      merchantName: r.merchant_name,
      orderId: r.order_id,
      orderCreatedAt: r.order_created_at instanceof Date ? r.order_created_at.toISOString() : String(r.order_created_at),
      orderStatus: r.order_status,
      deliveryFeeEgp: parseFloat(r.delivery_fee_egp),
      settled: r.settled_at !== null,
      settledAt: r.settled_at ? (r.settled_at instanceof Date ? r.settled_at.toISOString() : String(r.settled_at)) : null,
      settledByAdminId: r.settled_by_admin_id,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }))
  }

  /** Mark all pending settlements for a merchant as settled. */
  async settleMerchantDeliveryFees(
    merchantId: string,
    adminUserId: string,
    beforeDate?: string,
  ): Promise<SettleMerchantDeliveryFeesResponse> {
    const merchant = await this.prisma.merchant.findUnique({ where: { id: merchantId } })
    if (!merchant) throw new NotFoundException({ message: 'Merchant not found', code: 'MERCHANT_NOT_FOUND' })

    // Fetch pending settlements to count + sum
    let pending: Array<{ id: string; fee: string }>
    if (beforeDate) {
      pending = await this.prisma.$queryRaw`
        SELECT id, delivery_fee_egp::text AS fee
        FROM merchant_delivery_settlements
        WHERE merchant_id = ${merchantId}::uuid AND settled_at IS NULL AND created_at < ${new Date(beforeDate)}`
    } else {
      pending = await this.prisma.$queryRaw`
        SELECT id, delivery_fee_egp::text AS fee
        FROM merchant_delivery_settlements
        WHERE merchant_id = ${merchantId}::uuid AND settled_at IS NULL`
    }

    if (pending.length === 0) {
      return { ok: true, settledCount: 0, settledTotalEgp: 0 }
    }

    const ids = pending.map((p) => p.id)
    const total = pending.reduce((s, p) => s + parseFloat(p.fee), 0)

    await this.prisma.$executeRaw`
      UPDATE merchant_delivery_settlements
      SET settled_at = NOW(), settled_by_admin_id = ${adminUserId}::uuid
      WHERE id = ANY(${ids}::uuid[])
    `

    return { ok: true, settledCount: ids.length, settledTotalEgp: Math.round(total * 100) / 100 }
  }

  // ── OTP Stats — Story 15-4 ────────────────────────────────────────────────

  /**
   * Returns per-day OTP delivery stats for the last `days` days.
   * Each row: date, primaryDelivered, secondaryDelivered, failed, avgDurationMs
   */
  async getOtpStats(days: number): Promise<{
    rows: Array<{
      date: string
      primaryDelivered: number
      secondaryDelivered: number
      failed: number
      avgDurationMs: number | null
    }>
    totals: {
      primaryDelivered: number
      secondaryDelivered: number
      failed: number
    }
  }> {
    const rows = await this.prisma.$queryRaw<{
      date: string
      primary_delivered: bigint
      secondary_delivered: bigint
      failed_count: bigint
      avg_duration_ms: string | null
    }[]>`
      SELECT
        DATE(created_at AT TIME ZONE 'UTC')::text                               AS date,
        COUNT(*) FILTER (WHERE provider = 'twilio' AND status = 'delivered')    AS primary_delivered,
        COUNT(*) FILTER (WHERE provider = 'vonage' AND status = 'delivered')    AS secondary_delivered,
        COUNT(*) FILTER (WHERE status = 'failed')                               AS failed_count,
        AVG(duration_ms)::text                                                  AS avg_duration_ms
      FROM otp_delivery_logs
      WHERE created_at >= NOW() - (${days} || ' days')::INTERVAL
      GROUP BY DATE(created_at AT TIME ZONE 'UTC')
      ORDER BY date DESC
    `

    const mapped = rows.map((r) => ({
      date: r.date,
      primaryDelivered: Number(r.primary_delivered),
      secondaryDelivered: Number(r.secondary_delivered),
      failed: Number(r.failed_count),
      avgDurationMs: r.avg_duration_ms ? Math.round(parseFloat(r.avg_duration_ms)) : null,
    }))

    const totals = mapped.reduce(
      (acc, r) => ({
        primaryDelivered: acc.primaryDelivered + r.primaryDelivered,
        secondaryDelivered: acc.secondaryDelivered + r.secondaryDelivered,
        failed: acc.failed + r.failed,
      }),
      { primaryDelivered: 0, secondaryDelivered: 0, failed: 0 },
    )

    return { rows: mapped, totals }
  }
}
