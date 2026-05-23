import { IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsNotEmpty, IsNumber, IsPositive, IsString, IsUUID, Max, ValidateNested, ArrayMinSize, ArrayMaxSize } from 'class-validator'
import { Type } from 'class-transformer'

const VALID_PAYMENT_METHODS = ['cash_on_delivery', 'vodafone_cash', 'instapay'] as const
const MAX_ORDER_ITEMS = 20
const MAX_ITEM_QUANTITY = 99

class ScheduledOrderItemDto {
  @IsUUID()
  productId!: string

  @IsUUID()
  merchantId!: string

  @IsInt()
  @IsPositive()
  @Max(MAX_ITEM_QUANTITY)
  quantity!: number

  @IsNumber()
  @IsPositive()
  unitPrice!: number

  @IsString()
  @IsNotEmpty()
  productName!: string
}

export class CreateScheduledOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ORDER_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => ScheduledOrderItemDto)
  items!: ScheduledOrderItemDto[]

  @IsUUID()
  deliveryAddressId!: string

  @IsIn(VALID_PAYMENT_METHODS)
  paymentMethod!: 'cash_on_delivery' | 'vodafone_cash' | 'instapay'

  @IsUUID()
  neighborhoodId!: string

  /** ISO 8601 — must be at least 1 hour and at most 7 days ahead */
  @IsDateString()
  scheduledFor!: string

  @IsBoolean()
  isRecurring!: boolean
}
