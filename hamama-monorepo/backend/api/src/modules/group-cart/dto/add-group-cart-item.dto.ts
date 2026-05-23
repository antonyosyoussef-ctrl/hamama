import { IsUUID, IsInt, IsPositive, Max } from 'class-validator'

const MAX_ITEM_QUANTITY = 99

export class AddGroupCartItemDto {
  @IsUUID()
  productId!: string

  @IsInt()
  @IsPositive()
  @Max(MAX_ITEM_QUANTITY)
  quantity!: number
}
