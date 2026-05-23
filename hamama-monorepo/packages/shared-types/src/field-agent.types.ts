// Field Agent Types — Story 5.1: Field Agent Merchant Onboarding Flow

export type MerchantCategory =
  | 'groceries'
  | 'bakery'
  | 'dairy'
  | 'vegetables'
  | 'pharmacy'
  | 'other'

export interface OnboardingProduct {
  name: string
  price: number
  category: MerchantCategory
  photoUrl: string | null
}

export interface MerchantOnboardingRequest {
  shopName: string
  phone: string
  category: MerchantCategory
  lat: number
  lng: number
  neighborhoodId: string
  products: OnboardingProduct[]
}

export interface MerchantOnboardingResponse {
  merchantId: string
  userId: string
  productsCreated: number
}

// ─── Story 9.6: Field Agent Zone Assignment ───────────────────────────────────

export interface FieldAgentProfile {
  id: string
  phone: string
  assignedNeighborhoodIds: string[]
}

export interface FieldAgentZoneAssignment {
  agentId: string
  agentPhone: string
  assignedNeighborhoods: Array<{
    id: string
    displayNameAr: string
  }>
}

export interface UpdateFieldAgentZonesRequest {
  neighborhoodIds: string[]
}

export interface UpdateFieldAgentZonesResponse {
  agentId: string
  assignedNeighborhoodIds: string[]
  auditLogId: string
}

export interface NeighborhoodCoverageSummary {
  neighborhoodId: string
  displayNameAr: string
  assignedAgents: Array<{
    id: string
    phone: string
  }>
  activeMerchantCount: number
  pendingApprovalCount: number
  lastOnboardingDate: string | null
}
