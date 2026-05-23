import { IsString, Length, Matches } from 'class-validator'

/** DTO for POST /api/v1/referrals/apply — attach a referral code to the authenticated new user */
export class ApplyReferralDto {
  @IsString()
  @Length(6, 10)
  @Matches(/^[A-Z0-9]{6,10}$/, {
    message: 'كود الدعوة غير صحيح',
  })
  code!: string
}
