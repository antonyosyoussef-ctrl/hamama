import { Module, forwardRef } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { OrdersController } from './orders.controller'
import { OrdersService } from './orders.service'
import { OrdersGateway } from './orders.gateway'
import { PrismaModule } from '../../prisma/prisma.module'
import { FirebaseModule } from '../../firebase/firebase.module'
import { ORDER_TIMEOUT_QUEUE } from '../merchant-orders/order-timeout.processor'
import { StorageModule } from '../storage/storage.module'
import { DriverModule } from '../driver/driver.module'
import { ReferralModule } from '../referral/referral.module'
import { SmsModule } from '../sms/sms.module'
import { LoyaltyModule } from '../loyalty/loyalty.module'
import { FlashDealsModule } from '../flash-deals/flash-deals.module'
import { WalletModule } from '../wallet/wallet.module'
import { CitiesModule } from '../cities/cities.module'
import { DriverGamificationModule } from '../driver-gamification/driver-gamification.module'
import { PolicyContentModule } from '../policy-content/policy-content.module'

@Module({
  imports: [
    PrismaModule,
    FirebaseModule,
    StorageModule,
    DriverModule,
    ReferralModule,
    SmsModule,
    forwardRef(() => LoyaltyModule),
    forwardRef(() => FlashDealsModule),
    forwardRef(() => WalletModule),
    forwardRef(() => CitiesModule),
    forwardRef(() => DriverGamificationModule),
    forwardRef(() => PolicyContentModule),
    BullModule.registerQueue({ name: ORDER_TIMEOUT_QUEUE }),
  ],
  controllers: [OrdersController],
  providers: [OrdersService, OrdersGateway],
  exports: [OrdersService, OrdersGateway],
})
export class OrdersModule {}
