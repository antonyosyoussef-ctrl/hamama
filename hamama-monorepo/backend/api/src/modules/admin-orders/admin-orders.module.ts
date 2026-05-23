import { Module } from '@nestjs/common'
import { AdminOrdersController } from './admin-orders.controller'
import { AdminOrdersService } from './admin-orders.service'
import { PrismaModule } from '../../prisma/prisma.module'
import { WalletModule } from '../wallet/wallet.module'

@Module({
  imports: [PrismaModule, WalletModule],
  controllers: [AdminOrdersController],
  providers: [AdminOrdersService],
})
export class AdminOrdersModule {}
