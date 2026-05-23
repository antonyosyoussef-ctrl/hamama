/**
 * CategoryProductsQueryDto — Story 3.5 AC2/AC4
 *
 * Query params for GET /api/v1/products/by-category
 */
import { IsString, IsIn, IsUUID, IsOptional, IsInt, Min, Max } from 'class-validator'
import { Type } from 'class-transformer'

export class CategoryProductsQueryDto {
  @IsString()
  @IsIn(['grocery', 'dairy', 'pharmacy', 'produce', 'meals'])
  category!: string

  @IsUUID()
  neighborhoodId!: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 30
}
