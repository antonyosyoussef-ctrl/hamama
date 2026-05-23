import { Type } from 'class-transformer'
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsLatitude,
  IsLongitude,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator'
import { OnboardProductDto } from './onboard-product.dto'

const VALID_CATEGORIES = ['groceries', 'bakery', 'dairy', 'vegetables', 'pharmacy', 'other'] as const

/**
 * OnboardMerchantDto — Story 5.1: Field Agent Merchant Onboarding
 *
 * Validates the full onboarding payload submitted by a field agent.
 */
export class OnboardMerchantDto {
  @IsNotEmpty()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  shopName!: string

  /** Egyptian mobile number: 01[0125]XXXXXXXX */
  @IsNotEmpty()
  @IsString()
  @Matches(/^01[0125]\d{8}$/, {
    message: 'phone must be a valid Egyptian mobile number (e.g. 01012345678)',
  })
  phone!: string

  @IsNotEmpty()
  @IsIn(VALID_CATEGORIES, {
    message: `category must be one of: ${VALID_CATEGORIES.join(', ')}`,
  })
  category!: string

  @IsLatitude()
  lat!: number

  @IsLongitude()
  lng!: number

  @IsUUID()
  neighborhoodId!: string

  @IsArray()
  @ArrayMinSize(1, { message: 'At least one product is required' })
  @ValidateNested({ each: true })
  @Type(() => OnboardProductDto)
  products!: OnboardProductDto[]
}
