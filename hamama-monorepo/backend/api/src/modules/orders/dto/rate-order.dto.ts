import { IsInt, IsIn, IsOptional, IsString, MaxLength } from 'class-validator'

const VALID_EMOJI_VALUES = [1, 2, 3, 4, 5] as const

export class RateOrderDto {
  /** Emoji rating value 1–5. */
  @IsInt()
  @IsIn(VALID_EMOJI_VALUES)
  value!: 1 | 2 | 3 | 4 | 5

  /** Optional free-text review — must never be required (AC5). */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  review?: string
}
