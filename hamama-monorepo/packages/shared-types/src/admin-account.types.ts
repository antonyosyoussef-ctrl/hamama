/**
 * Admin Account Management Types — Story 9.3
 *
 * Types for admin account search, status display, and activation/deactivation.
 */

// ─── Enums ─────────────────────────────────────────────────────────────────────

export type AccountStatus = 'active' | 'suspended' | 'pending'

export type UserRole = 'customer' | 'merchant' | 'driver' | 'field_agent' | 'admin'

export enum DeactivationReason {
  policy_violation = 'policy_violation',
  fraud = 'fraud',
  spam = 'spam',
  support_request = 'support_request',
  other = 'other',
}

export const DEACTIVATION_REASON_LABELS: Record<DeactivationReason, string> = {
  [DeactivationReason.policy_violation]: 'مخالفة السياسات',
  [DeactivationReason.fraud]: 'احتيال',
  [DeactivationReason.spam]: 'سبام / إساءة',
  [DeactivationReason.support_request]: 'طلب دعم',
  [DeactivationReason.other]: 'أخرى',
}

// ─── Response Types ────────────────────────────────────────────────────────────

export interface AdminAccountSearchResult {
  /** Internal UUID */
  id: string
  /** Firebase UID */
  uid: string
  phone: string
  role: UserRole
  accountStatus: AccountStatus
  createdAt: string
  /** Merchant name (populated when role = merchant) */
  merchantName?: string
  /** Driver first name (populated when role = driver) */
  driverName?: string
}

export interface AccountStatusUpdateResponse {
  uid: string
  previousStatus: AccountStatus
  newStatus: AccountStatus
  auditLogId: string
}

// ─── Request Types ─────────────────────────────────────────────────────────────

export interface AccountStatusUpdateRequest {
  reason: DeactivationReason
  /** Optional free-text note */
  note?: string
}
