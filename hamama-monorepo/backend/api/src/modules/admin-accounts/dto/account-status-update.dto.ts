import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator'
import { DeactivationReason } from '@hamama/shared-types'

export class AccountStatusUpdateDto {
  @IsEnum(DeactivationReason, { message: 'reason must be a valid DeactivationReason' })
  reason!: DeactivationReason

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string
}
