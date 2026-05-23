import { IsOptional, IsString, Length, Matches } from 'class-validator'

const EGYPT_PHONE_REGEX = /^01[0125]\d{8}$/
const VALID_ROLES = ['customer', 'merchant', 'driver'] as const
const ROLE_REGEX = new RegExp(`^(${VALID_ROLES.join('|')})$`)
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const REFERRAL_CODE_REGEX = /^[A-Z0-9]{6,10}$/

export class VerifyOtpDto {
  @IsString()
  @Matches(EGYPT_PHONE_REGEX, {
    message: 'رقم الموبايل غير صحيح',
  })
  phone!: string

  @IsString()
  @Length(6, 6, { message: 'كود التحقق يجب أن يكون 6 أرقام' })
  @Matches(/^\d{6}$/, { message: 'كود التحقق يجب أن يكون 6 أرقام فقط' })
  otp!: string

  @IsString()
  @Matches(ROLE_REGEX, {
    message: 'الدور غير صحيح',
  })
  role!: string

  /**
   * Optional neighborhood UUID from GPS detection on mobile.
   * If absent, backend will use the default seed neighborhood.
   */
  @IsOptional()
  @IsString()
  @Matches(UUID_REGEX, {
    message: 'neighborhoodId يجب أن يكون UUID صحيح',
  })
  neighborhoodId?: string

  /**
   * Optional referral code from deep link.
   * Story 7.3: attributed to the new user after successful OTP registration.
   */
  @IsOptional()
  @IsString()
  @Length(6, 10)
  @Matches(REFERRAL_CODE_REGEX, {
    message: 'كود الدعوة غير صحيح',
  })
  referralCode?: string
}

