import { IsOptional, IsUUID } from 'class-validator'

export class ListRecipesDto {
  @IsOptional()
  @IsUUID()
  neighborhoodId?: string
}
