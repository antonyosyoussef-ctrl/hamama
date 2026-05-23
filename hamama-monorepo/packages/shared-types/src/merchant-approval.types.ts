/**
 * Merchant Approval Types — Story 9.2: Merchant Approval Workflow
 *
 * Shared types for the admin approval queue and decision flow.
 * Used by both the backend API and the admin frontend.
 */

/**
 * Predefined rejection reasons — admin selects from dropdown (AC4: reason required).
 * Values are stored as audit log notes for immutable record-keeping.
 */
export enum MerchantApprovalRejectionReason {
  OutsideCoverageArea = 'outside_coverage_area',
  IncompleteProducts = 'incomplete_products',
  DuplicateRegistration = 'duplicate_registration',
  InvalidLocation = 'invalid_location',
  UnresponsiveMerchant = 'unresponsive_merchant',
  Other = 'other',
}

/**
 * Arabic display labels for each rejection reason — used in admin UI dropdown.
 */
export const REJECTION_REASON_LABELS: Record<MerchantApprovalRejectionReason, string> = {
  [MerchantApprovalRejectionReason.OutsideCoverageArea]: 'خارج نطاق التغطية',
  [MerchantApprovalRejectionReason.IncompleteProducts]: 'كتالوج المنتجات غير مكتمل',
  [MerchantApprovalRejectionReason.DuplicateRegistration]: 'تسجيل مكرر',
  [MerchantApprovalRejectionReason.InvalidLocation]: 'الموقع الجغرافي غير صحيح',
  [MerchantApprovalRejectionReason.UnresponsiveMerchant]: 'صاحب المحل لا يستجيب',
  [MerchantApprovalRejectionReason.Other]: 'سبب آخر',
}

/**
 * Full pending merchant application as shown in the admin approval queue.
 * AC1: Includes shop name, category, GPS location, phone, product count, and field agent.
 */
export interface MerchantApprovalApplication {
  id: string
  name: string
  userId: string
  phone: string
  neighborhoodId: string
  /** Primary product category (from first product in catalog) */
  category: string | null
  /** GPS latitude — WGS84 */
  lat: number | null
  /** GPS longitude — WGS84 */
  lng: number | null
  /** Total number of products in catalog */
  productCount: number
  /** Field agent User.id who onboarded this merchant */
  fieldAgentId: string | null
  /** Field agent phone number for display */
  fieldAgentPhone: string | null
  createdAt: string // ISO 8601
}

/**
 * Admin decision payload — approve or reject.
 */
export type MerchantApprovalDecision =
  | { action: 'approve'; note?: string }
  | { action: 'reject'; reason: MerchantApprovalRejectionReason }
