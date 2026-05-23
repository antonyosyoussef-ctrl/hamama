/**
 * AdminExportWorker — Story 9.4: Platform Data CSV Export
 *
 * BullMQ processor for async CSV export jobs (AC4).
 * Handles exports where date range > 90 days.
 *
 * Job payload: { type, dateFrom, dateTo, neighborhoodId?, adminUserId }
 *
 * On completion:
 *   - Stores the generated CSV in Redis with a 24-hour TTL (keyed by jobId).
 *   - Logs completion so an admin notification channel can pick it up.
 *
 * Note: Actual email/push delivery is wired through the FCM/notification
 * system and is intentionally decoupled from this worker (AC4).
 */
import { Processor, WorkerHost } from '@nestjs/bullmq'
import { Logger } from '@nestjs/common'
import { Job } from 'bullmq'
import { AdminExportService, EXPORT_QUEUE_NAME } from './admin-export.service'
import { RedisService } from '../redis/redis.service'
import type { AdminExportType } from '@hamama/shared-types'

/** TTL for the stored CSV in Redis after async job completes (24 hours). */
const CSV_TTL_SECONDS = 60 * 60 * 24

export interface ExportJobPayload {
  type: AdminExportType
  dateFrom: string
  dateTo: string
  neighborhoodId?: string
  adminUserId: string
}

@Processor(EXPORT_QUEUE_NAME)
export class AdminExportWorker extends WorkerHost {
  private readonly logger = new Logger(AdminExportWorker.name)

  constructor(
    private readonly exportService: AdminExportService,
    private readonly redis: RedisService,
  ) {
    super()
  }

  async process(job: Job<ExportJobPayload>): Promise<void> {
    const { type, dateFrom, dateTo, neighborhoodId, adminUserId } =
      job.data

    this.logger.log(
      `Processing async CSV export job ${job.id}: type=${type} admin=${adminUserId}`,
    )

    const from = new Date(dateFrom)
    const to = new Date(dateTo)
    to.setHours(23, 59, 59, 999)

    const csv = await this.exportService.generateCsv(
      type,
      from,
      to,
      neighborhoodId,
    )

    // Store in Redis — admin can poll or we notify via FCM/email (AC4)
    const redisKey = `export:${String(job.id)}`
    await this.redis.set(redisKey, csv, CSV_TTL_SECONDS)

    this.logger.log(
      `Async CSV export job ${job.id} complete — stored at key ${redisKey} (TTL ${CSV_TTL_SECONDS}s)`,
    )
  }
}
