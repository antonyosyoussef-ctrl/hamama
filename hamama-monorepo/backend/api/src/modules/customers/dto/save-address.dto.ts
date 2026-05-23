import { IsNumber, IsUUID, IsBoolean, IsOptional, IsString, MaxLength, Min, Max } from 'class-validator'

/**
 * SaveAddressDto — Story 3.1 AC2/AC3/AC4
 * Body for POST /api/v1/customers/me/addresses
 */
export class SaveAddressDto {
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat!: number

  @IsNumber()
  @Min(-180)
  @Max(180)
  lng!: number

  @IsUUID()
  neighborhoodId!: string

  @IsOptional()
  @IsString()
  @MaxLength(50)
  label?: string

  @IsBoolean()
  isDefault!: boolean
}
