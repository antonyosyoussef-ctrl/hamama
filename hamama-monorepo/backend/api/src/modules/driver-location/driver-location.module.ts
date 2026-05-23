import { Module } from '@nestjs/common'
import { DriverLocationController, CustomerDriverLocationController } from './driver-location.controller'
import { DriverLocationService } from './driver-location.service'
import { PrismaModule } from '../../prisma/prisma.module'
import { RedisModule } from '../redis/redis.module'

/**
 * DriverLocationModule — Story 13-1: Real-time Driver GPS Map
 *
 * Provides two controllers:
 *   - DriverLocationController: POST /driver/location (DriverGuard)
 *   - CustomerDriverLocationController: GET /orders/:id/driver-location (CustomerGuard)
 */
@Module({
  imports: [PrismaModule, RedisModule],
  controllers: [DriverLocationController, CustomerDriverLocationController],
  providers: [DriverLocationService],
  exports: [DriverLocationService],
})
export class DriverLocationModule {}
