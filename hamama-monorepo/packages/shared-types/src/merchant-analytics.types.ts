/**
 * Merchant analytics types — Story 13-2: Merchant Analytics Dashboard
 */

export type AnalyticsPeriodDays = 7 | 30 | 90

export interface DailyRevenue {
  /** ISO date string e.g. '2025-01-15' */
  date: string
  revenueEgp: number
  orders: number
}

export interface PeakHourSlot {
  /** Hour of day 0–23 */
  hour: number
  /** 0 = Sunday … 6 = Saturday */
  dayOfWeek: number
  avgOrders: number
}

export interface TopProduct {
  productName: string
  orderCount: number
  revenueEgp: number
}

export interface MerchantAnalyticsSummary {
  periodDays: AnalyticsPeriodDays
  totalRevenueEgp: number
  totalOrders: number
  /** Percentage change vs previous same-length period. null when no prior data. */
  deltaRevenuePct: number | null
  dailyRevenue: DailyRevenue[]
  peakHours: PeakHourSlot[]
  topProducts: TopProduct[]
}
