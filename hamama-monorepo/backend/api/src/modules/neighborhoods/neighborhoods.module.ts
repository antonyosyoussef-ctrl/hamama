import { Module } from '@nestjs/common'
import { NeighborhoodsService } from './neighborhoods.service'
import { NeighborhoodsRepository } from './neighborhoods.repository'
import { NeighborhoodsController } from './neighborhoods.controller'
import { PrismaModule } from '../../prisma/prisma.module'

/**
 * NeighborhoodsModule — Story 3.1: GPS Location Detection & Neighborhood Assignment
 *
 * Provides:
 *   GET /api/v1/neighborhoods/nearest?lat=X&lng=Y  — find nearest neighborhood by GPS coords
 *   GET /api/v1/neighborhoods                       — list all active neighborhoods
 */
@Module({
  imports: [PrismaModule],
  providers: [NeighborhoodsService, NeighborhoodsRepository],
  controllers: [NeighborhoodsController],
  exports: [NeighborhoodsService],
})
export class NeighborhoodsModule {}
