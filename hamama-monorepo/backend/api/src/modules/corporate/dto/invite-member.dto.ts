/**
 * Invite Member DTO — Story 12.4
 */
import { IsString, IsIn } from 'class-validator'
import type { CorporateMemberRole } from '@hamama/shared-types'

export class InviteMemberDto {
  /** Customer phone number to invite */
  @IsString()
  phone!: string

  @IsIn(['admin', 'manager'])
  role!: CorporateMemberRole
}
