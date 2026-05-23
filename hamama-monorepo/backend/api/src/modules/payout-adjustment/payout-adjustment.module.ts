import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module'
import { PayoutAdjustmentController } from './payout-adjustment.controller'
import { PayoutAdjustmentService } from './payout-adjustment.service'

/**
 * PayoutAdjustmentModule — Story 9.5: Manual Payout Override with Audit Log
 *
 * Provides:
 *   POST /admin/payout/adjustment          — apply manual override
 *   GET  /admin/payout/adjustment/history  — audit history with badge data
 *
 * FirebaseModule and FcmModule are @Global() — no explicit import needed.
 */
@Module({
  imports: [PrismaModule],
  controllers: [PayoutAdjustmentController],
  providers: [PayoutAdjustmentService],
})
export class PayoutAdjustmentModule {}
