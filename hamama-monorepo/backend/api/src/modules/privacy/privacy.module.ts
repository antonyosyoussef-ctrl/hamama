import { Module } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { PrivacyDeletionProcessor } from './privacy-deletion.processor'
import { PrismaModule } from '../../prisma/prisma.module'
import { areLocalQueuesDisabled } from '../../common/local-runtime'

const queueProviders = areLocalQueuesDisabled() ? [] : [PrivacyDeletionProcessor]

/**
 * PrivacyModule — Story 2.6: PDPL Law 151/2020 Data Deletion
 *
 * Registers the BullMQ 'data-deletion' queue processor.
 * The queue is also registered in AuthModule for job dispatching.
 * This module ONLY handles job processing.
 */
@Module({
  imports: [
    BullModule.registerQueue({ name: 'data-deletion' }),
    PrismaModule,
  ],
  providers: queueProviders,
})
export class PrivacyModule {}
