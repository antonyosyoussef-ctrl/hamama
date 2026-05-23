import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module'
import { AdminFieldAgentController } from './admin-field-agent.controller'
import { AdminFieldAgentService } from './admin-field-agent.service'

/**
 * AdminFieldAgentModule — Story 9.6: Field Agent Zone Assignment
 *
 * Admin-only endpoints for managing field agent zone assignments and
 * viewing neighborhood coverage summaries.
 *
 * FirebaseModule is @Global() — no need to import here.
 */
@Module({
  imports: [PrismaModule],
  controllers: [AdminFieldAgentController],
  providers: [AdminFieldAgentService],
})
export class AdminFieldAgentModule {}
