import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module'
import { VoiceOrdersController } from './voice-orders.controller'
import { VoiceOrdersRepository } from './voice-orders.repository'
import { VoiceOrdersService } from './voice-orders.service'

@Module({
  imports: [PrismaModule],
  controllers: [VoiceOrdersController],
  providers: [VoiceOrdersService, VoiceOrdersRepository],
})
export class VoiceOrdersModule {}
