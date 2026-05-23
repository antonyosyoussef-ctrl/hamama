import { Module } from '@nestjs/common'
import { ScheduleModule } from '@nestjs/schedule'
import { PrismaModule } from '../../prisma/prisma.module'
import { FcmModule } from '../fcm/fcm.module'
import { MerchantFlashDealsController, CustomerFlashDealsController } from './flash-deals.controller'
import { FlashDealsService } from './flash-deals.service'

/**
 * FlashDealsModule — Story 11.5: عروض فلاش (done)
 *
 * Provides:
 *   POST/GET/DELETE /merchant/flash-deals  — merchant deal management
 *   GET             /flash-deals/active    — customer active deals
 *
 * FlashDealsService is exported for use by OrdersModule
 * (flash deal price resolution at checkout).
 *
 * Cron: every 5 minutes — auto-expire stale deals.
 */
@Module({
  imports: [
    ScheduleModule.forRoot(),
    PrismaModule,
    FcmModule,
  ],
  controllers: [MerchantFlashDealsController, CustomerFlashDealsController],
  providers: [FlashDealsService],
  exports: [FlashDealsService],
})
export class FlashDealsModule {}
