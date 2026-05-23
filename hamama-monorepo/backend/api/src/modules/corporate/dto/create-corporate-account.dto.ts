/**
 * Create Corporate Account DTO — Story 12.4
 */
import { IsString, IsOptional, IsUUID, IsNumber, IsArray, ValidateNested, IsInt, Min, IsIn } from 'class-validator'
import { Type } from 'class-transformer'

export class BlockedWindowDto {
  @IsInt()
  @Min(0)
  dayOfWeek!: number

  @IsInt()
  @Min(0)
  startHour!: number

  @IsInt()
  @Min(0)
  endHour!: number

  @IsString()
  labelAr!: string
}

export class CorporateLimitsDto {
  @IsNumber()
  @Min(0)
  perOrderBudgetEgp!: number

  @IsInt()
  @Min(1)
  maxLineQuantity!: number

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BlockedWindowDto)
  blockedWindows!: BlockedWindowDto[]
}

export class CreateCorporateAccountDto {
  @IsString()
  companyName!: string

  @IsOptional()
  @IsString()
  taxRef?: string

  @IsOptional()
  @IsString()
  billingRef?: string

  @IsString()
  officeAddress!: string

  @IsString()
  contactPhone!: string

  @IsUUID()
  defaultNeighborhoodId!: string

  @ValidateNested()
  @Type(() => CorporateLimitsDto)
  limits!: CorporateLimitsDto
}

export class UpdateCorporateAccountDto {
  @IsOptional()
  @IsString()
  companyName?: string

  @IsOptional()
  @IsString()
  taxRef?: string

  @IsOptional()
  @IsString()
  billingRef?: string

  @IsOptional()
  @IsString()
  officeAddress?: string

  @IsOptional()
  @IsString()
  contactPhone?: string

  @IsOptional()
  @IsUUID()
  defaultNeighborhoodId?: string

  @IsOptional()
  @ValidateNested()
  @Type(() => CorporateLimitsDto)
  limits?: CorporateLimitsDto

  @IsOptional()
  isActive?: boolean
}
