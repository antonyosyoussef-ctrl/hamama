import { IsString, Matches } from 'class-validator'

/**
 * Egyptian mobile phone numbers:
 * - Vodafone: 010xxxxxxxx
 * - Orange:   012xxxxxxxx
 * - Etisalat: 011xxxxxxxx
 * - WE:       015xxxxxxxx
 * Total: 11 digits (no country code)
 */
const EGYPT_PHONE_REGEX = /^01[0125]\d{8}$/

const VALID_ROLES = ['customer', 'merchant', 'driver'] as const
const ROLE_REGEX = new RegExp(`^(${VALID_ROLES.join('|')})$`)

export class SendOtpDto {
  @IsString()
  @Matches(EGYPT_PHONE_REGEX, {
    message: 'رقم الموبايل غير صحيح — أدخل رقم مصري صحيح (01xxxxxxxxx)',
  })
  phone!: string

  @IsString()
  @Matches(ROLE_REGEX, {
    message: 'الدور غير صحيح — يجب أن يكون customer أو merchant أو driver',
  })
  role!: string
}
