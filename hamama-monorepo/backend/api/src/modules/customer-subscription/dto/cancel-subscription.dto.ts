/**
 * DTOs for Customer Subscription — Story 11.1
 */
import { IsString, IsNotEmpty } from 'class-validator'

/** PATCH /customer/subscription/cancel — no body needed; kept for extensibility */
export class CancelSubscriptionDto {
  // No fields required — cancellation is a simple action
}

/** Webhook payload from Paymob (reused from digital-payment pattern) */
export class CustomerSubscriptionWebhookDto {
  @IsString()
  @IsNotEmpty()
  hmac!: string
}
