/**
 * Admin BI report types — Story 13-5: Admin BI Reports
 */

export interface CityKpiSummary {
  cityId: string
  cityName: string
  periodDays: number
  totalOrders: number
  totalRevenueEgp: number
  activeCustomers: number
  activeMerchants: number
  avgDeliveryMinutes: number
  cancellationRatePct: number
}

export interface RetentionCohortRow {
  cohortMonth: string   // e.g. '2025-01'
  cohortSize: number
  week1RetentionPct: number
  week4RetentionPct: number
  week8RetentionPct: number
}

export interface DriverPayoutRow {
  driverId: string
  driverName: string
  totalOrders: number
  totalEarnedEgp: number
  bonusEgp: number
  periodStart: string
  periodEnd: string
}

export interface NeighborhoodFunnel {
  neighborhoodId: string
  neighborhoodName: string
  impressions: number    // distinct customers who saw merchant listing
  orders: number
  conversionRatePct: number
}

export interface GetCityKpiResponse {
  kpi: CityKpiSummary
}

export interface GetRetentionResponse {
  cohorts: RetentionCohortRow[]
}

export interface GetDriverPayoutsResponse {
  payouts: DriverPayoutRow[]
}

export interface GetNeighborhoodFunnelResponse {
  funnel: NeighborhoodFunnel
}

// ─── Merchant BI — Story 15-1: Admin Merchant Reports ─────────────────────────

export interface MerchantBiSummary {
  merchantId: string
  merchantName: string
  neighborhoodId: string
  neighborhoodName: string
  subscriptionTier: string
  isActive: boolean
  totalOrders: number
  totalRevenueEgp: number
  avgOrderValueEgp: number
  cancellationRatePct: number
  totalProducts: number
  availableProducts: number
  walletBalanceEgp: number
}

export interface MerchantRecentOrder {
  orderId: string
  status: string
  totalAmount: number
  createdAt: string
}

export interface MerchantBiDetail extends MerchantBiSummary {
  recentOrders: MerchantRecentOrder[]
}

export interface AdminMerchantProductRow {
  id: string
  name: string
  category: string
  price: number
  isAvailable: boolean
  photoUrl: string | null
  neighborhoodId: string
  updatedAt: string
}

export interface GetMerchantsSummaryResponse {
  merchants: MerchantBiSummary[]
}

export interface GetMerchantDetailResponse {
  merchant: MerchantBiDetail
}

export interface GetAdminMerchantProductsResponse {
  products: AdminMerchantProductRow[]
  total: number
}
