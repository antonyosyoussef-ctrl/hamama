import { Module } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { PrismaModule } from '../../prisma/prisma.module'
import { MerchantOrdersController } from './merchant-orders.controller'
import { MerchantOrdersService } from './merchant-orders.service'
import { OrderTimeoutProcessor, ORDER_TIMEOUT_QUEUE } from './order-timeout.processor'
import { MerchantSubscriptionModule } from '../merchant-subscription/merchant-subscription.module'
import { WalletModule } from '../wallet/wallet.module'
import { areLocalQueuesDisabled } from '../../common/local-runtime'

const queueProviders = areLocalQueuesDisabled() ? [] : [OrderTimeoutProcessor]

/**
 * MerchantOrdersModule — Story 5.2: Two-Button Merchant Interface + Story 5.3: Audio Alert + Story 12.6: Hamama Pay capture
 *
 * Provides order management endpoints for merchants.
 * FirebaseModule is @Global() — no need to import here.
 * Registers the order-timeout BullMQ queue and processor.
 */
@Module({
  imports: [
    PrismaModule,
    BullModule.registerQueue({ name: ORDER_TIMEOUT_QUEUE }),
    MerchantSubscriptionModule,
    WalletModule,
  ],
  controllers: [MerchantOrdersController],
  providers: [MerchantOrdersService, ...queueProviders],
  exports: [MerchantOrdersService],
})
export class MerchantOrdersModule {}
