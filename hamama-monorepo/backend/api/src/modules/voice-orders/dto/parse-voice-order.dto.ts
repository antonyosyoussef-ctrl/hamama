import { IsNotEmpty, IsString, IsUUID } from 'class-validator'

export class ParseVoiceOrderDto {
  @IsString()
  @IsNotEmpty()
  transcript!: string

  @IsUUID()
  neighborhoodId!: string
}
