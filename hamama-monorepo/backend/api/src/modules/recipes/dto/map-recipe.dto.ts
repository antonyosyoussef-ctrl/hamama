import { IsUUID } from 'class-validator'

export class MapRecipeDto {
  @IsUUID()
  neighborhoodId!: string
}
