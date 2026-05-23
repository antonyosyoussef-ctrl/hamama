import { IsOptional, IsString, MaxLength } from 'class-validator'

/**
 * ApproveMerchantDto — Story 2.4
 * Body payload for POST /api/v1/admin/merchants/:id/approve
 * The internal note is optional — admin can approve without a comment.
 */
export class ApproveMerchantDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string
}
