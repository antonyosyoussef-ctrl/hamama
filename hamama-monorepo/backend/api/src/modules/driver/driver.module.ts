import { Module } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { DriverController } from './driver.controller'
import { AdminDriverIdentityController } from './admin-driver-identity.controller'
import { DriverService, CASHOUT_QUEUE } from './driver.service'
import { DriverTierService } from './driver-tier.service'
import { CashoutProcessor } from './cashout.processor'
import { TierEvaluationProcessor, TierEvaluationScheduler, TIER_EVAL_QUEUE } from './tier-evaluation.processor'
import { PaymobService } from '../payments/paymob.service'
import { FirebaseModule } from '../../firebase/firebase.module'
import { areLocalQueuesDisabled } from '../../common/local-runtime'
import { DriverGamificationModule } from '../driver-gamification/driver-gamification.module'

const queueProviders = areLocalQueuesDisabled()
  ? []
  : [CashoutProcessor, TierEvaluationProcessor, TierEvaluationScheduler]

/**
 * DriverModule — Story 2.3: Driver Identity Verification Upload
 *                Story 6.4: Instant Cashout to Vodafone Cash
 *                Story 6.6: Star Driver Badge & Performance Visibility
 *                Story 6.7: VIP Driver Tier & Progression Screen
 *                Story 15-3: National ID private bucket + admin signed URLs
 *
 * Provides verification upload, cashout, tier evaluation endpoints.
 * Registers the BullMQ driver-cashout queue and nightly tier-evaluation queue.
 */
@Module({
  imports: [
    FirebaseModule,
    BullModule.registerQueue({ name: CASHOUT_QUEUE }),
    BullModule.registerQueue({ name: TIER_EVAL_QUEUE }),
    DriverGamificationModule,
  ],
  controllers: [DriverController, AdminDriverIdentityController],
  providers: [
    DriverService,
    DriverTierService,
    PaymobService,
    ...queueProviders,
  ],
  exports: [DriverTierService],
})
export class DriverModule {}
