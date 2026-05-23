import { Module } from '@nestjs/common'
import { DriverGamificationController } from './driver-gamification.controller'
import { DriverGamificationService } from './driver-gamification.service'
import { PrismaModule } from '../../prisma/prisma.module'
import { FirebaseModule } from '../../firebase/firebase.module'

/**
 * DriverGamificationModule — Story 14-2: Driver Earnings Challenges & Bonuses
 *
 * Provides:
 *   GET   /api/v1/driver/challenges
 *   GET   /api/v1/admin/driver-challenges
 *   PATCH /api/v1/admin/driver-challenges/:id/deactivate
 *
 * Exports DriverGamificationService so OrdersModule and DriverModule can inject it.
 */
@Module({
  imports: [PrismaModule, FirebaseModule],
  controllers: [DriverGamificationController],
  providers: [DriverGamificationService],
  exports: [DriverGamificationService],
})
export class DriverGamificationModule {}
