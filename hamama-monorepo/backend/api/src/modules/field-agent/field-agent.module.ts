import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module'
import { NeighborhoodsModule } from '../neighborhoods/neighborhoods.module'
import { FieldAgentController } from './field-agent.controller'
import { FieldAgentService } from './field-agent.service'

/**
 * FieldAgentModule — Story 5.1: Field Agent Merchant Onboarding Flow
 *
 * Provides the field agent onboarding flow:
 *  POST /api/v1/field-agent/merchants/onboard
 *  GET  /api/v1/field-agent/neighborhoods  — list all active neighborhoods (review fix F1)
 *
 * FirebaseModule is @Global() — no need to import here.
 * FcmModule is @Global() — no need to import for notifications.
 */
@Module({
  imports: [PrismaModule, NeighborhoodsModule],
  providers: [FieldAgentService],
  controllers: [FieldAgentController],
})
export class FieldAgentModule {}
