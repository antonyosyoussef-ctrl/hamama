/**
 * PopularProductsQueryDto — Story 3.3 AC5
 *
 * Query params for GET /api/v1/products/popular
 */
import { IsUUID, IsOptional, IsInt, Min, Max } from 'class-validator'
import { Type } from 'class-transformer'

export class PopularProductsQueryDto {
  @IsUUID()
  neighborhoodId!: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 10
}
