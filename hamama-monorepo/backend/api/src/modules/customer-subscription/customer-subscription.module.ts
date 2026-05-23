import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module'
import { PaymentsModule } from '../payments/payments.module'
import { CustomerSubscriptionController } from './customer-subscription.controller'
import { CustomerSubscriptionService } from './customer-subscription.service'

/**
 * CustomerSubscriptionModule — Story 11.1: Hamama Plus Customer Subscription
 *
 * Provides:
 *   GET   /customer/subscription          — current status + plan
 *   POST  /customer/subscription/checkout — initiate Paymob payment
 *   POST  /customer/subscription/webhook  — Paymob callback
 *   PATCH /customer/subscription/cancel   — cancel auto-renewal
 *
 * FirebaseModule is @Global() — no explicit import needed.
 * Exports CustomerSubscriptionService for use by OrdersModule.
 */
@Module({
  imports: [PrismaModule, PaymentsModule],
  controllers: [CustomerSubscriptionController],
  providers: [CustomerSubscriptionService],
  exports: [CustomerSubscriptionService],
})
export class CustomerSubscriptionModule {}
