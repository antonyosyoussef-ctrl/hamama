/**
 * Corporate Order DTOs — Story 12.4
 */
import { IsString, IsUUID, IsNumber, IsArray, IsInt, Min, ValidateNested, IsIn } from 'class-validator'
import { Type } from 'class-transformer'

export class CorporateCateringOrderItemDto {
  @IsUUID()
  productId!: string

  @IsUUID()
  merchantId!: string

  @IsInt()
  @Min(1)
  quantity!: number

  @IsNumber()
  @Min(0)
  unitPrice!: number

  @IsString()
  productName!: string
}

export class CreateCorporateOrderDto {
  @IsUUID()
  corporateAccountId!: string

  @IsString()
  deliveryDate!: string

  @IsString()
  deliveryWindow!: string

  @IsNumber()
  @Min(0)
  budgetEgp!: number

  @IsInt()
  @Min(1)
  participantCount!: number

  @IsUUID()
  deliveryAddressId!: string

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CorporateCateringOrderItemDto)
  items!: CorporateCateringOrderItemDto[]

  @IsIn(['cash_on_delivery', 'invoice'])
  paymentMethod!: 'cash_on_delivery' | 'invoice'
}
