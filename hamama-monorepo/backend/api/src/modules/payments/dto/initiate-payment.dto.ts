/**
 * Initiate Payment DTO — Story 4.3
 */
import { IsNotEmpty, IsString, IsIn, IsUUID } from 'class-validator'

export class InitiatePaymentDto {
  @IsUUID()
  @IsNotEmpty()
  orderId!: string

  @IsString()
  @IsIn(['vodafone_cash', 'instapay'])
  paymentMethod!: 'vodafone_cash' | 'instapay'
}
