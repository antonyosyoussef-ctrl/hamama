/**
 * Corporate Types — Story 12.4: B2B Corporate Catering Accounts
 *
 * CorporateAccount: company-level account with limits and billing info.
 * CorporateMember: link between a customer and a corporate account with role.
 * CorporateLimits: per-order budget cap, max line quantity, blocked windows.
 * CorporateCateringOrderRequest: order payload for bulk catering checkout.
 * CorporateCheckoutValidation: validation result with per-rule violations.
 */

/** Role within a corporate account */
export type CorporateMemberRole = 'admin' | 'manager'

/** Blocked delivery time window (e.g., Friday afternoon) */
export interface BlockedWindow {
  /** Day of week: 0 = Sunday, 6 = Saturday */
  dayOfWeek: number
  /** 24h start hour, e.g. 12 */
  startHour: number
  /** 24h end hour, e.g. 17 */
  endHour: number
  /** Human-readable label in Arabic */
  labelAr: string
}

/** Per-account order limits configured by admin */
export interface CorporateLimits {
  /** Maximum total order value (sum of all items + delivery fee) in EGP */
  perOrderBudgetEgp: number
  /** Maximum quantity allowed for a single line item */
  maxLineQuantity: number
  /** List of blocked delivery windows for bulk orders */
  blockedWindows: BlockedWindow[]
}

/** A corporate account — separate from personal customer profiles */
export interface CorporateAccount {
  id: string
  companyName: string
  /** Tax registration number or billing reference */
  taxRef?: string
  billingRef?: string
  /** Office delivery address (free text) */
  officeAddress: string
  contactPhone: string
  defaultNeighborhoodId: string
  limits: CorporateLimits
  isActive: boolean
  memberCount: number
  createdAt: string
  updatedAt: string
}

/** A member (customer) linked to a corporate account */
export interface CorporateMember {
  id: string
  corporateAccountId: string
  customerId: string
  /** Customer phone number (for display) */
  customerPhone?: string
  role: CorporateMemberRole
  invitedAt: string
  /** Null = invitation not yet accepted */
  acceptedAt: string | null
}

// ─── Request Payloads ────────────────────────────────────────────────────────

export interface CreateCorporateAccountRequest {
  companyName: string
  taxRef?: string
  billingRef?: string
  officeAddress: string
  contactPhone: string
  defaultNeighborhoodId: string
  limits: CorporateLimits
}

export interface UpdateCorporateAccountRequest {
  companyName?: string
  taxRef?: string
  billingRef?: string
  officeAddress?: string
  contactPhone?: string
  defaultNeighborhoodId?: string
  limits?: CorporateLimits
  isActive?: boolean
}

export interface InviteMemberRequest {
  /** Customer phone number to invite */
  phone: string
  role: CorporateMemberRole
}

/** A single line item in a corporate catering order */
export interface CorporateCateringOrderItem {
  productId: string
  merchantId: string
  quantity: number
  unitPrice: number
  productName: string
}

/** Payload sent by order managers for corporate catering checkout */
export interface CorporateCateringOrderRequest {
  corporateAccountId: string
  /** ISO date string, e.g. "2026-05-10" */
  deliveryDate: string
  /** Human-readable window, e.g. "12:00–14:00" */
  deliveryWindow: string
  /** Requested budget ceiling in EGP */
  budgetEgp: number
  participantCount: number
  deliveryAddressId: string
  items: CorporateCateringOrderItem[]
  paymentMethod: 'cash_on_delivery' | 'invoice'
}

// ─── Response Payloads ────────────────────────────────────────────────────────

/** A single limit violation */
export interface CorporateViolation {
  /** 'budget' | 'quantity' | 'window' */
  rule: string
  /** Arabic product label if applicable */
  ingredientLabelAr?: string
  /** Arabic human-readable message */
  message: string
}

/** Result of POST /corporate/orders/validate */
export interface CorporateCheckoutValidation {
  ok: boolean
  violations: CorporateViolation[]
}

/** Summary returned from GET /corporate/me */
export interface MyCorporateAccountsResponse {
  accounts: CorporateAccount[]
}

/** Response from POST /api/v1/admin/corporate-accounts */
export interface CorporateAccountResponse {
  account: CorporateAccount
}

/** Response from GET /api/v1/admin/corporate-accounts */
export interface AdminCorporateAccountsResponse {
  accounts: CorporateAccount[]
  total: number
}

/** Response from POST /api/v1/admin/corporate-accounts/:id/members */
export interface InviteMemberResponse {
  member: CorporateMember
}

/** Response from POST /corporate/orders */
export interface CorporateOrderResponse {
  orderId: string
  /** ISO date-time of scheduled delivery */
  scheduledFor: string
  /** URL to corporate receipt PDF/HTML */
  receiptUrl?: string
}
