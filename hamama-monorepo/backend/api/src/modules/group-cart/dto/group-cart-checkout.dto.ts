import { IsIn, IsUUID } from 'class-validator'

const VALID_PAYMENT_METHODS = ['cash_on_delivery', 'vodafone_cash', 'instapay'] as const

export class GroupCartCheckoutDto {
  @IsUUID()
  deliveryAddressId!: string

  @IsIn(VALID_PAYMENT_METHODS)
  paymentMethod!: 'cash_on_delivery' | 'vodafone_cash' | 'instapay'
}
