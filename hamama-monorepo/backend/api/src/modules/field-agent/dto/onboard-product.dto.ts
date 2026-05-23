import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, IsUrl, MaxLength, Min, MinLength } from 'class-validator'

const VALID_CATEGORIES = ['groceries', 'bakery', 'dairy', 'vegetables', 'pharmacy', 'other'] as const

/**
 * OnboardProductDto — Story 5.1: Single product entry during field agent onboarding.
 */
export class OnboardProductDto {
  @IsNotEmpty()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'price must be greater than 0' })
  price!: number

  @IsNotEmpty()
  @IsIn(VALID_CATEGORIES, {
    message: `category must be one of: ${VALID_CATEGORIES.join(', ')}`,
  })
  category!: string

  @IsOptional()
  @IsUrl()
  photoUrl!: string | null
}
