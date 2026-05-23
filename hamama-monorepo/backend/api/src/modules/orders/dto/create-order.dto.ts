import { IsArray, IsUUID, IsNumber, IsPositive, IsInt, IsIn, ValidateNested, ArrayMinSize, ArrayMaxSize, Max, IsOptional, IsBoolean } from 'class-validator'
import { Type } from 'class-transformer'

const VALID_PAYMENT_METHODS = ['cash_on_delivery', 'vodafone_cash', 'instapay', 'hamama_pay', 'card', 'international_card'] as const

/** Maximum distinct items per order — prevents DoS via oversized payloads */
const MAX_ORDER_ITEMS = 20

/** Maximum quantity per single item — prevents abuse (e.g. quantity=99999) */
const MAX_ITEM_QUANTITY = 99

class CreateOrderItemDto {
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
}

export class CreateOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ORDER_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[]

  @IsUUID()
  deliveryAddressId!: string

  @IsIn(VALID_PAYMENT_METHODS)
  paymentMethod!: 'cash_on_delivery' | 'vodafone_cash' | 'instapay' | 'hamama_pay' | 'card' | 'international_card'

  @IsUUID()
  neighborhoodId!: string

  /** Story 11.4: Whether to redeem loyalty points at checkout */
  @IsOptional()
  @IsBoolean()
  redeemPoints?: boolean
}
