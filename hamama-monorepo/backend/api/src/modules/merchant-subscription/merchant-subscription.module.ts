import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module'
import { PaymentsModule } from '../payments/payments.module'
import {
  MerchantSubscriptionController,
  AdminMerchantSubscriptionController,
} from './merchant-subscription.controller'
import { MerchantSubscriptionService } from './merchant-subscription.service'

/**
 * MerchantSubscriptionModule — Story 8.2: Subscription Tier Display & Feature Comparison
 *
 * Provides:
 *   GET  /merchant/subscription             — current tier + comparison table
 *   POST /merchant/subscription/upgrade     — initiate Paymob premium payment
 *   POST /merchant/subscription/webhook     — Paymob callback (subscription)
 *   PATCH /admin/merchants/:id/subscription-tier — admin manual tier update
 *
 * FirebaseModule is @Global() — no explicit import needed.
 */
@Module({
  imports: [PrismaModule, PaymentsModule],
  controllers: [MerchantSubscriptionController, AdminMerchantSubscriptionController],
  providers: [MerchantSubscriptionService],
  exports: [MerchantSubscriptionService],
})
export class MerchantSubscriptionModule {}
