import { IsString, Length, Matches } from 'class-validator'

/**
 * DTO for POST /api/v1/auth/otp/verify-login
 * Story 2.2: OTP Login — Returning Users
 *
 * Only phone + otp needed — role and neighborhoodId are restored from the DB record.
 * This ensures the returning user's existing profile (role, neighborhood) is used.
 */
const EGYPT_PHONE_REGEX = /^01[0125]\d{8}$/

export class VerifyLoginOtpDto {
  @IsString()
  @Matches(EGYPT_PHONE_REGEX, {
    message: 'رقم الموبايل غير صحيح',
  })
  phone!: string

  @IsString()
  @Length(6, 6, { message: 'كود التحقق يجب أن يكون 6 أرقام' })
  @Matches(/^\d{6}$/, { message: 'كود التحقق يجب أن يكون 6 أرقام فقط' })
  otp!: string
}
