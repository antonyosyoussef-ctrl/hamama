/**
 * Dark Store types — Story 12.7: Dark Store Pilot Fulfillment
 *
 * DarkStore: Hamama-operated fulfillment node with neighborhood coverage,
 *            operating hours, and GPS location.
 */

export type DarkStoreFulfillmentLabel = 'hamama_fulfilled'

export interface OperatingHours {
  /** 'HH:MM' 24-hour */
  open: string
  /** 'HH:MM' 24-hour */
  close: string
}

export interface DarkStore {
  id: string
  nameAr: string
  city: string
  /** IDs of neighborhoods this dark store covers */
  neighborhoodCoverageIds: string[]
  gpsLat: number
  gpsLng: number
  operatingHours: OperatingHours
  isActive: boolean
  /** ID of the synthetic Merchant row created at dark-store setup time */
  syntheticMerchantId: string
  createdAt: string
  updatedAt: string
}

export interface DarkStoreInventoryItem {
  id: string
  darkStoreId: string
  productId: string
  stockLevel: number
  isAvailable: boolean
  /** Estimated fulfillment time in minutes (default 30) */
  etaMinutes: number
  updatedAt: string
}

// ─── Admin DTOs ────────────────────────────────────────────────────────────────

export interface CreateDarkStoreRequest {
  nameAr: string
  city: string
  neighborhoodCoverageIds: string[]
  gpsLat: number
  gpsLng: number
  operatingHours: OperatingHours
}

export interface UpdateDarkStoreRequest {
  nameAr?: string
  city?: string
  neighborhoodCoverageIds?: string[]
  gpsLat?: number
  gpsLng?: number
  operatingHours?: OperatingHours
  isActive?: boolean
}

export interface BulkUpsertInventoryItem {
  productId: string
  stockLevel: number
  isAvailable: boolean
  etaMinutes?: number
}

export interface BulkUpsertInventoryRequest {
  items: BulkUpsertInventoryItem[]
}

export interface DarkStoreListResponse {
  darkStores: DarkStore[]
  total: number
}

export interface DarkStoreInventoryResponse {
  darkStoreId: string
  items: DarkStoreInventoryItem[]
  total: number
}
