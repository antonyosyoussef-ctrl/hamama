/**
 * MerchantWeeklyTopSellerProcessor — Story 8.3
 *
 * BullMQ processor for the merchant-weekly-top-seller queue.
 * Runs every Sunday at 10:00 AM Cairo time (scheduled by
 * MerchantWeeklyTopSellerScheduler on module init).
 *
 * For each active merchant that completed at least one delivered order
 * in the past 7 days:
 *   1. Determines their top-selling product by total quantity sold
 *      (deterministic tie-breaker: lowest productId alphabetically).
 *   2. Sends a celebratory Arabic push notification via FCM.
 *
 * Merchants with zero completed orders are silently skipped (AC2).
 * Per-merchant failures are logged but do not block other merchants (AC5).
 */
import { Processor, WorkerHost } from '@nestjs/bullmq'
import { Logger } from '@nestjs/common'
import { Job } from 'bullmq'
import { PrismaService } from '../../prisma/prisma.service'
import { FcmService } from '../fcm/fcm.service'
import type { MerchantWeeklyTopSellerNotificationPayload } from '@hamama/shared-types'

export const MERCHANT_WEEKLY_TOP_SELLER_QUEUE = 'merchant-weekly-top-seller'

/** FCM data payload type discriminator */
export const MERCHANT_WEEKLY_TOP_SELLER_TYPE = 'merchant_weekly_top_seller'

/** Deep-link route that opens the merchant earnings screen on the weekly tab */
const EARNINGS_WEEKLY_DEEP_LINK = '/(home)/earnings?tab=week'

/** Notification title shown in the system tray */
const NOTIFICATION_TITLE = 'أكتر منتج اتباع الأسبوع 🎉'

@Processor(MERCHANT_WEEKLY_TOP_SELLER_QUEUE)
export class MerchantWeeklyTopSellerProcessor extends WorkerHost {
  private readonly logger = new Logger(MerchantWeeklyTopSellerProcessor.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcm: FcmService,
  ) {
    super()
  }

  async process(_job: Job): Promise<void> {
    this.logger.log('Weekly top-seller job started')

    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

    // Fetch all distinct merchants that have at least one delivered order item
    // in the past 7 days, along with their FCM token.
    const merchantRows = await this.prisma.orderItem.findMany({
      where: {
        order: {
          status: 'delivered',
          updatedAt: { gte: since },
        },
      },
      select: {
        merchantId: true,
        productId: true,
        productName: true,
        quantity: true,
        merchant: {
          select: {
            user: { select: { id: true, fcmToken: true } },
          },
        },
      },
    })

    if (merchantRows.length === 0) {
      this.logger.log('Weekly top-seller job: no delivered orders in past 7 days — skipping all')
      return
    }

    // Aggregate per-merchant product quantities
    type ProductAgg = { productName: string; totalQty: number }
    const merchantMap = new Map<
      string,
      {
        fcmToken: string | null
        products: Map<string, ProductAgg>
      }
    >()

    for (const row of merchantRows) {
      let entry = merchantMap.get(row.merchantId)
      if (!entry) {
        entry = {
          fcmToken: row.merchant.user.fcmToken ?? null,
          products: new Map(),
        }
        merchantMap.set(row.merchantId, entry)
      }
      const existing = entry.products.get(row.productId)
      if (existing) {
        existing.totalQty += row.quantity
      } else {
        entry.products.set(row.productId, {
          productName: row.productName,
          totalQty: row.quantity,
        })
      }
    }

    // Send one notification per merchant
    let sent = 0
    let skipped = 0
    let failed = 0

    for (const [merchantId, { fcmToken, products }] of merchantMap) {
      try {
        // Determine top seller — highest quantity; tie-breaker: lowest productId (alphabetical)
        let topProductId: string | null = null
        let topProductName = ''
        let topQty = 0

        for (const [productId, { productName, totalQty }] of products) {
          if (
            totalQty > topQty ||
            (totalQty === topQty && topProductId !== null && productId < topProductId)
          ) {
            topProductId = productId
            topProductName = productName
            topQty = totalQty
          }
        }

        if (!topProductId || topQty === 0) {
          // Should not happen (merchantMap only contains merchants with >0 orders)
          skipped++
          continue
        }

        const body = `أكتر منتج اتباع الأسبوع ده: ${topProductName} - ${topQty} أوردر`
        const data: MerchantWeeklyTopSellerNotificationPayload = {
          type: MERCHANT_WEEKLY_TOP_SELLER_TYPE,
          productName: topProductName,
          orderCount: String(topQty),
          deepLink: EARNINGS_WEEKLY_DEEP_LINK,
        }

        // Convert payload to Record<string, string> for FCM (all values must be strings)
        await this.fcm.sendToToken(
          fcmToken,
          NOTIFICATION_TITLE,
          body,
          data as unknown as Record<string, string>,
        )

        sent++
        this.logger.log(
          `Weekly top-seller notification sent — merchantId=${merchantId} product="${topProductName}" orders=${topQty}`,
        )
      } catch (err) {
        // AC5: per-merchant failure must not block the rest
        failed++
        this.logger.error(
          `Weekly top-seller job failed for merchantId=${merchantId}: ${String(err)}`,
        )
      }
    }

    this.logger.log(
      `Weekly top-seller job complete — sent=${sent} skipped=${skipped} failed=${failed}`,
    )
  }
}
