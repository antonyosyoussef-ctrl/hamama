/**
 * MerchantWeeklyTopSellerScheduler — Story 8.3
 *
 * Registers the repeatable BullMQ job on module init.
 * The job fires every Sunday at 10:00 AM Africa/Cairo (UTC+2 — Egypt does not
 * observe DST, so this is equivalent to 08:00 UTC on Sundays).
 *
 * Uses the `tz` option provided by BullMQ so the schedule is expressed in
 * local Cairo time rather than server UTC.
 */
import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import { Queue } from 'bullmq'
import { MERCHANT_WEEKLY_TOP_SELLER_QUEUE } from './merchant-weekly-top-seller.processor'

/** Cron pattern — 10:00 AM every Sunday */
const SUNDAY_10AM_CRON = '0 10 * * 0'

/** IANA timezone for Cairo — Egypt does not observe DST */
const CAIRO_TZ = 'Africa/Cairo'

@Injectable()
export class MerchantWeeklyTopSellerScheduler implements OnModuleInit {
  private readonly logger = new Logger(MerchantWeeklyTopSellerScheduler.name)

  constructor(
    @InjectQueue(MERCHANT_WEEKLY_TOP_SELLER_QUEUE)
    private readonly queue: Queue,
  ) {}

  async onModuleInit(): Promise<void> {
    // Remove stale repeatable jobs with the same key before re-registering,
    // so that redeployments do not accumulate duplicate schedules.
    const existing = await this.queue.getRepeatableJobs()
    for (const job of existing) {
      if (job.name === 'weekly-top-seller') {
        await this.queue.removeRepeatableByKey(job.key)
        this.logger.log(`Removed stale repeatable job key: ${job.key}`)
      }
    }

    await this.queue.add(
      'weekly-top-seller',
      {},
      {
        repeat: {
          pattern: SUNDAY_10AM_CRON,
          tz: CAIRO_TZ,
        },
        removeOnComplete: { count: 10 },
        removeOnFail: { count: 50 },
      },
    )

    this.logger.log(
      `Weekly top-seller job scheduled: cron="${SUNDAY_10AM_CRON}" tz="${CAIRO_TZ}"`,
    )
  }
}
