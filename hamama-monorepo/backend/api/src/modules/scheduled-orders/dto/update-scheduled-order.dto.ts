import { IsDateString } from 'class-validator'

export class UpdateScheduledOrderDto {
  /** ISO 8601 — must be at least 1 hour ahead of now */
  @IsDateString()
  scheduledFor!: string
}
