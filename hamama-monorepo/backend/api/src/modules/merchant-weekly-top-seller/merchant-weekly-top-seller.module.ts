/**
 * MerchantWeeklyTopSellerModule — Story 8.3
 *
 * Registers the BullMQ queue, processor, and scheduler for the weekly
 * top-seller celebratory notification job.
 *
 * FcmModule is @Global() — no explicit import needed here.
 */
import { Module } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { PrismaModule } from '../../prisma/prisma.module'
import {
  MerchantWeeklyTopSellerProcessor,
  MERCHANT_WEEKLY_TOP_SELLER_QUEUE,
} from './merchant-weekly-top-seller.processor'
import { MerchantWeeklyTopSellerScheduler } from './merchant-weekly-top-seller.scheduler'
import { areLocalQueuesDisabled } from '../../common/local-runtime'

const queueProviders = areLocalQueuesDisabled()
  ? []
  : [MerchantWeeklyTopSellerProcessor, MerchantWeeklyTopSellerScheduler]

@Module({
  imports: [
    PrismaModule,
    BullModule.registerQueue({ name: MERCHANT_WEEKLY_TOP_SELLER_QUEUE }),
  ],
  providers: queueProviders,
})
export class MerchantWeeklyTopSellerModule {}
