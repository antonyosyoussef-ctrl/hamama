import { Module } from '@nestjs/common'
import { MerchantAnalyticsController } from './merchant-analytics.controller'
import { MerchantAnalyticsService } from './merchant-analytics.service'
import { PrismaModule } from '../../prisma/prisma.module'
import { RedisModule } from '../redis/redis.module'

/**
 * MerchantAnalyticsModule — Story 13-2: Merchant Analytics Dashboard
 *
 * Provides:
 *   GET /merchant/analytics?days=7|30|90  (MerchantGuard)
 */
@Module({
  imports: [PrismaModule, RedisModule],
  controllers: [MerchantAnalyticsController],
  providers: [MerchantAnalyticsService],
})
export class MerchantAnalyticsModule {}
