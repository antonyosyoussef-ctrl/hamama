import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module'
import { RecommendationsController } from './recommendations.controller'
import { RecommendationsRepository } from './recommendations.repository'
import { RecommendationsService } from './recommendations.service'

@Module({
  imports: [PrismaModule],
  controllers: [RecommendationsController],
  providers: [RecommendationsService, RecommendationsRepository],
})
export class RecommendationsModule {}