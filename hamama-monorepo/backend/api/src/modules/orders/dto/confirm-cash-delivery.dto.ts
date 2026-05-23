import { IsNumber, IsPositive } from 'class-validator'

export class ConfirmCashDeliveryDto {
  @IsNumber()
  @IsPositive()
  cashCollectedAmount!: number
}
