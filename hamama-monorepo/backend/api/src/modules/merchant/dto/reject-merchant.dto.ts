import { IsEnum, IsNotEmpty } from 'class-validator'
import { MerchantApprovalRejectionReason } from '@hamama/shared-types'

/**
 * RejectMerchantDto — Story 9.2 (extends Story 2.4)
 * Body payload for PATCH /api/v1/admin/merchants/:id/reject
 * The reason field is REQUIRED and must be one of the predefined enum values (AC4).
 */
export class RejectMerchantDto {
  @IsNotEmpty({ message: 'سبب الرفض مطلوب' })
  @IsEnum(MerchantApprovalRejectionReason, {
    message: `reason must be one of: ${Object.values(MerchantApprovalRejectionReason).join(', ')}`,
  })
  reason!: MerchantApprovalRejectionReason
}
