import { Module } from '@nestjs/common'
import { ScheduleModule } from '@nestjs/schedule'
import { PrismaModule } from '../../prisma/prisma.module'
import { FcmModule } from '../fcm/fcm.module'
import { LoyaltyController } from './loyalty.controller'
import { LoyaltyService } from './loyalty.service'

/**
 * LoyaltyModule — Story 11.4: حمامة بوينتس
 *
 * Provides:
 *   GET /loyalty/balance   — customer loyalty balance
 *   GET /loyalty/history   — paginated transaction log
 *
 * LoyaltyService is exported for use by OrdersModule
 * (credit on delivery, redeem at checkout).
 * Cron job: daily at 02:00 UTC — expiry warning + expiry.
 */
@Module({
  imports: [
    ScheduleModule.forRoot(),
    PrismaModule,
    FcmModule,
  ],
  controllers: [LoyaltyController],
  providers: [LoyaltyService],
  exports: [LoyaltyService],
})
export class LoyaltyModule {}
