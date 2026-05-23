/**
 * SearchProductsQueryDto — Story 3.4 AC2/AC3
 *
 * Query params for GET /api/v1/products/search
 */
import { IsString, IsUUID, IsOptional, IsInt, Min, Max, MinLength, MaxLength } from 'class-validator'
import { Transform, Type } from 'class-transformer'

export class SearchProductsQueryDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  q!: string

  @IsUUID()
  neighborhoodId!: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 30
}
