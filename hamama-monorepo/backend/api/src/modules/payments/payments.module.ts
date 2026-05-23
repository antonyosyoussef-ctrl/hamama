import { Module, forwardRef } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { PaymentsController } from './payments.controller'
import { PaymentsService } from './payments.service'
import { PaymobService } from './paymob.service'
import { PrismaModule } from '../../prisma/prisma.module'
import { OrdersModule } from '../orders/orders.module'
import { WalletModule } from '../wallet/wallet.module'
import { PaymentRetryProcessor, PAYMENT_RETRY_QUEUE } from './payment-retry.processor'
import { areLocalQueuesDisabled } from '../../common/local-runtime'

const queueProviders = areLocalQueuesDisabled() ? [] : [PaymentRetryProcessor]

@Module({
  imports: [
    PrismaModule,
    forwardRef(() => OrdersModule),
    forwardRef(() => WalletModule),
    BullModule.registerQueue({ name: PAYMENT_RETRY_QUEUE }),
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService, PaymobService, ...queueProviders],
  exports: [PaymentsService, PaymobService],
})
export class PaymentsModule {}
