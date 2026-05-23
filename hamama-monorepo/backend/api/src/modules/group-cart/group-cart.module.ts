import { Module } from '@nestjs/common'
import { ScheduleModule } from '@nestjs/schedule'
import { PrismaModule } from '../../prisma/prisma.module'
import { FcmModule } from '../fcm/fcm.module'
import { OrdersModule } from '../orders/orders.module'
import { GroupCartController } from './group-cart.controller'
import { GroupCartService } from './group-cart.service'

/**
 * GroupCartModule — Story 11.3: Group Order — Shared Cart with Friends
 *
 * Provides:
 *   POST   /group-cart                      — create session
 *   GET    /group-cart/:token               — get current state
 *   POST   /group-cart/:token/join          — join as participant
 *   POST   /group-cart/:token/items         — add item
 *   DELETE /group-cart/:token/items/:itemId — remove own item
 *   POST   /group-cart/:token/checkout      — creator checkout
 *
 * Uses @nestjs/schedule cron job to expire stale carts every minute.
 * Socket.IO real-time sync via OrdersGateway (optional injection).
 */
@Module({
  imports: [
    ScheduleModule.forRoot(),
    PrismaModule,
    FcmModule,
    OrdersModule,
  ],
  controllers: [GroupCartController],
  providers: [GroupCartService],
  exports: [GroupCartService],
})
export class GroupCartModule {}
