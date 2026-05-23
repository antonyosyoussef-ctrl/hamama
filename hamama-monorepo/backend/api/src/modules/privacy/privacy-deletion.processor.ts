import { Processor, WorkerHost } from '@nestjs/bullmq'
import { Logger } from '@nestjs/common'
import { Job } from 'bullmq'
import { PrismaService } from '../../prisma/prisma.service'

interface DeletionJobData {
  userId: string
  requestId: string
}

/**
 * PrivacyDeletionProcessor — Story 2.6 AC3
 *
 * Processes data_deletion queue jobs after the 72-hour delay.
 * Anonymises all PII for the specified user per PDPL Law 151/2020.
 *
 * Actions performed:
 *  1. Anonymise User.phone → "DELETED_<userId>" (preserves row for referential integrity)
 *  2. Clear User.fcmToken → null
 *  3. Set User.deletedAt → NOW()
 *  4. Update DataDeletionRequest.status → 'completed', processedAt → NOW()
 *  5. Write AuditLog entry 'privacy_deletion_completed'
 */
@Processor('data-deletion')
export class PrivacyDeletionProcessor extends WorkerHost {
  private readonly logger = new Logger(PrivacyDeletionProcessor.name)

  constructor(private readonly prisma: PrismaService) {
    super()
  }

  async process(job: Job<DeletionJobData>): Promise<void> {
    const { userId, requestId } = job.data

    this.logger.log(`Processing deletion job for userId=${userId}, requestId=${requestId}`)

    try {
      // 1. Look up the deletion request first
      const deletionRequest = await this.prisma.dataDeletionRequest.findUnique({
        where: { id: requestId },
      })

      if (!deletionRequest || deletionRequest.status !== 'pending') {
        this.logger.warn(`Deletion request ${requestId} is not pending (status=${deletionRequest?.status ?? 'not found'}) — skipping`)
        return
      }

      // 2. Anonymise user PII in a transaction
      const processedAt = new Date()
      await this.prisma.$transaction([
        // Story 15-2 AC6: overwrite encrypted PII with tombstone marker [DELETED]
        // and clear phoneHash so the phone slot is freed for account re-registration.
        this.prisma.user.update({
          where: { id: userId },
          data: {
            phone: '[DELETED]',
            phoneHash: null,
            displayName: null,
            fcmToken: null,
            deletedAt: processedAt,
          },
        }),

        // Mark deletion request as completed
        this.prisma.dataDeletionRequest.update({
          where: { id: requestId },
          data: {
            status: 'completed',
            processedAt,
          },
        }),

        // Write completion audit log
        this.prisma.auditLog.create({
          data: {
            action: 'privacy_deletion_completed',
            entityType: 'user',
            entityId: userId,
            performedBy: userId,
            notes: `PDPL Law 151/2020: All PII anonymised for user ${userId}. Phone anonymised, FCM token cleared, deletedAt set. Deletion request ${requestId} completed.`,
          },
        }),
      ])

      this.logger.log(`Data deletion completed for userId=${userId}, requestId=${requestId}`)
    } catch (err) {
      this.logger.error(`Deletion job failed for userId=${userId}: ${String(err)}`)

      // Update request status to 'failed' so admin can investigate
      try {
        await this.prisma.dataDeletionRequest.update({
          where: { id: requestId },
          data: { status: 'failed' },
        })
      } catch {
        // Best-effort status update
      }

      throw err  // Re-throw so BullMQ retries (up to 3 attempts)
    }
  }
}
