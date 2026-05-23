import { IsNumber, Min, Max } from 'class-validator'

export class TopUpDto {
  @IsNumber()
  @Min(10)
  @Max(10000)
  amountEgp!: number
}

export class GetTransactionsQueryDto {
  cursor?: string
  limit?: number
}
