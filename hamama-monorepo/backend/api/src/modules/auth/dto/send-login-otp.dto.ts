import { IsString, Matches } from 'class-validator'

/**
 * DTO for POST /api/v1/auth/otp/send-login
 * Story 2.2: OTP Login — Returning Users
 *
 * Only phone is needed — role is retrieved from the DB record.
 * This prevents role spoofing through the login flow.
 */
const EGYPT_PHONE_REGEX = /^01[0125]\d{8}$/

export class SendLoginOtpDto {
  @IsString()
  @Matches(EGYPT_PHONE_REGEX, {
    message: 'رقم الموبايل غير صحيح — أدخل رقم مصري صحيح (01xxxxxxxxx)',
  })
  phone!: string
}
