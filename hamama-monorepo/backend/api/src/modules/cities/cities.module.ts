import { Module } from '@nestjs/common'
import { AdminCitiesController, PublicCitiesController } from './cities.controller'
import { CitiesService } from './cities.service'
import { CitiesRepository } from './cities.repository'
import { LaunchReadinessService } from './launch-readiness.service'
import { LaunchReadinessController } from './launch-readiness.controller'
import { PrismaModule } from '../../prisma/prisma.module'

@Module({
  imports: [PrismaModule],
  controllers: [AdminCitiesController, PublicCitiesController, LaunchReadinessController],
  providers: [CitiesService, CitiesRepository, LaunchReadinessService],
  exports: [CitiesService],
})
export class CitiesModule {}
