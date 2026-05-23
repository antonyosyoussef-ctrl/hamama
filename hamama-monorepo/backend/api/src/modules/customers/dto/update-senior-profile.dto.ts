import { IsBoolean, IsOptional, IsString, Matches } from 'class-validator'

/**
 * UpdateSeniorProfileDto — Story 7.5 AC1/AC2/AC6
 * Body for PATCH /api/v1/customers/me/profile
 *
 * When trustedContactPhone is null the existing trusted contact is removed.
 * Egyptian mobile format: 01x followed by 8 digits (01[0125]XXXXXXXX).
 */
export class UpdateSeniorProfileDto {
  @IsBoolean()
  isSenior!: boolean

  /**
   * Egyptian mobile number in local format (01XXXXXXXXX).
   * Pass null to remove the existing trusted contact phone.
   * Omit the field entirely to leave it unchanged (not supported — must be explicit).
   */
  @IsOptional()
  @IsString()
  @Matches(/^01[0125][0-9]{8}$/, {
    message: 'trustedContactPhone must be a valid Egyptian mobile number (e.g. 01012345678)',
  })
  trustedContactPhone?: string | null
}
