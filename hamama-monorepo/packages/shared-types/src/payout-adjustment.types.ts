/**
 * Payout Adjustment Types — Story 9.5: Manual Payout Override with Audit Log
 */

/** Which account type is being adjusted */
export type ManualAdjustmentTargetType = 'driver' | 'merchant'

/** Structured reason for the manual adjustment — shown in audit trail */
export type ManualAdjustmentReason =
  | 'dispute_resolution'
  | 'data_correction'
  | 'goodwill'
  | 'penalty'
  | 'other'

/** Arabic labels for each reason — used in UI dropdowns and audit display */
export const ADJUSTMENT_REASON_LABELS: Record<ManualAdjustmentReason, string> = {
  dispute_resolution: 'حل نزاع',
  data_correction: 'تصحيح بيانات',
  goodwill: 'تعويض',
  penalty: 'خصم عقوبة',
  other: 'أخرى',
}

/** Request body for POST /api/v1/admin/payout/adjustment */
export interface ManualPayoutAdjustmentRequest {
  /** Whether the target is a driver or merchant */
  targetType: ManualAdjustmentTargetType
  /** Internal UUID of the Driver or Merchant record */
  targetId: string
  /**
   * Signed adjustment amount in EGP.
   * Positive = credit; negative = debit.
   * Must be non-zero and within [-99999.99, 99999.99].
   */
  amountEGP: number
  /** Structured reason from the dropdown */
  reason: ManualAdjustmentReason
  /** Free-text explanation — required, 5–500 chars */
  notes: string
}

/** Immutable transaction record persisted for audit and history display */
export interface ManualAdjustmentTransaction {
  id: string
  targetType: ManualAdjustmentTargetType
  targetId: string
  adminId: string
  amountEGP: number
  reason: ManualAdjustmentReason
  notes: string
  /** Balance after the adjustment was applied */
  newBalanceEGP: number
  createdAt: string  // ISO 8601
}

/** Response shape for POST /api/v1/admin/payout/adjustment */
export interface ManualPayoutAdjustmentResponse {
  transaction: ManualAdjustmentTransaction
}
