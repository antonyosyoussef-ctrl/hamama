import { IsEnum, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator'
import { ProductCategory } from './create-merchant-product.dto'

export class UpdateMerchantProductDto {
  @IsString()
  @MaxLength(255)
  @IsOptional()
  name?: string

  @IsNumber()
  @Min(0.01)
  @IsOptional()
  price?: number

  @IsEnum(ProductCategory)
  @IsOptional()
  category?: ProductCategory

  @IsString()
  @IsOptional()
  photoUrl?: string | null
}
