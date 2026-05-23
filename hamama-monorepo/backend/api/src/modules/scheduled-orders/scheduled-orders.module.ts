import { Module } from '@nestjs/common'
import { ScheduleModule } from '@nestjs/schedule'
import { PrismaModule } from '../../prisma/prisma.module'
import { FcmModule } from '../fcm/fcm.module'
import { OrdersModule } from '../orders/orders.module'
import { ScheduledOrdersController } from './scheduled-orders.controller'
import { ScheduledOrdersService } from './scheduled-orders.service'

/**
 * ScheduledOrdersModule — Story 11.2: Scheduled & Recurring Orders
 *
 * Provides:
 *   POST   /orders/schedule       — create a scheduled order
 *   GET    /orders/scheduled      — list pending scheduled orders
 *   PATCH  /orders/scheduled/:id  — edit delivery time
 *   DELETE /orders/scheduled/:id  — cancel
 *
 * Uses @nestjs/schedule cron job to trigger orders 30 min before scheduledFor.
 * FirebaseModule is @Global() — no explicit import needed.
 */
@Module({
  imports: [
    ScheduleModule.forRoot(),
    PrismaModule,
    FcmModule,
    OrdersModule,
  ],
  controllers: [ScheduledOrdersController],
  providers: [ScheduledOrdersService],
  exports: [ScheduledOrdersService],
})
export class ScheduledOrdersModule {}
