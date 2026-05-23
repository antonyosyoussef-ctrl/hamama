/**
 * ValidateCartDto — Story 3.6 AC6
 *
 * Request body for POST /api/v1/cart/validate.
 * Validates cart items availability before checkout.
 */
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator'

export class CartItemDto {
  @IsUUID()
  productId!: string

  @IsUUID()
  merchantId!: string

  @IsInt()
  @Min(1)
  quantity!: number
}

export class ValidateCartDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CartItemDto)
  items!: CartItemDto[]

  @IsUUID()
  neighborhoodId!: string
}
