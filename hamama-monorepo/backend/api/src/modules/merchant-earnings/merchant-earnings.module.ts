import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module'
import { MerchantEarningsController } from './merchant-earnings.controller'
import { MerchantEarningsService } from './merchant-earnings.service'

/**
 * MerchantEarningsModule — Story 8.1: Merchant Earnings Dashboard
 *
 * Provides:
 *   GET /merchant/earnings          — earnings summary + paginated order list
 *   GET /merchant/earnings/:orderId — completed order detail
 *
 * FirebaseModule is @Global() — no explicit import needed here.
 */
@Module({
  imports: [PrismaModule],
  controllers: [MerchantEarningsController],
  providers: [MerchantEarningsService],
})
export class MerchantEarningsModule {}
