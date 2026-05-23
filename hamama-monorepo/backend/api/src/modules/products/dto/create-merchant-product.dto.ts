import { IsEnum, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator'

export enum ProductCategory {
  GROCERIES = 'groceries',
  BAKERY = 'bakery',
  DAIRY = 'dairy',
  VEGETABLES = 'vegetables',
  PHARMACY = 'pharmacy',
  OTHER = 'other',
}

export class CreateMerchantProductDto {
  @IsString()
  @MaxLength(255)
  name!: string

  @IsNumber()
  @Min(0.01)
  price!: number

  @IsEnum(ProductCategory)
  category!: ProductCategory

  @IsString()
  @IsOptional()
  photoUrl?: string | null
}
