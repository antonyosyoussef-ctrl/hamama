import { Module } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { AdminExportController } from './admin-export.controller'
import { AdminExportService, EXPORT_QUEUE_NAME } from './admin-export.service'
import { AdminExportWorker } from './admin-export.worker'
import { PrismaModule } from '../../prisma/prisma.module'
import { areLocalQueuesDisabled } from '../../common/local-runtime'

const queueProviders = areLocalQueuesDisabled() ? [] : [AdminExportWorker]

@Module({
  imports: [
    PrismaModule,
    BullModule.registerQueue({ name: EXPORT_QUEUE_NAME }),
  ],
  controllers: [AdminExportController],
  providers: [AdminExportService, ...queueProviders],
})
export class AdminExportModule {}
