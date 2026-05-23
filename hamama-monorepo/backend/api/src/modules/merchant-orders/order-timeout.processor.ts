/**
 * OrderTimeoutProcessor — Story 5.3 AC5
 *
 * Processes order-timeout queue jobs.
 * When a merchant does not accept an order within 3 minutes, this processor
 * transitions the order status to 'timeout_expired' (treated as cancelled for MVP)
 * and writes an audit entry to order_status_history.
 *
 * The job is enqueued with a 3-minute delay immediately after the order is created.
 * If the merchant accepts or cancels before the delay fires, the job is still
 * processed — but the status guard (order.status !== 'pending') prevents any
 * duplicate transition.
 */
import { Processor, WorkerHost } from '@nestjs/bullmq'
import { Logger } from '@nestjs/common'
import { Job } from 'bullmq'
import { PrismaService } from '../../prisma/prisma.service'

export interface OrderTimeoutJobData {
  orderId: string
}

export const ORDER_TIMEOUT_QUEUE = 'order-timeout'

@Processor(ORDER_TIMEOUT_QUEUE)
export class OrderTimeoutProcessor extends WorkerHost {
  private readonly logger = new Logger(OrderTimeoutProcessor.name)

  constructor(private readonly prisma: PrismaService) {
    super()
  }

  async process(job: Job<OrderTimeoutJobData>): Promise<void> {
    const { orderId } = job.data

    this.logger.log(`Processing order timeout for orderId=${orderId}`)

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, neighborhoodId: true },
    })

    if (!order) {
      this.logger.warn(`Order ${orderId} not found — skipping timeout`)
      return
    }

    // Guard: only cancel if still pending (merchant may have already accepted)
    if (order.status !== 'pending') {
      this.logger.log(
        `Order ${orderId} is already in status '${order.status}' — timeout no-op`,
      )
      return
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: { status: 'cancelled' },
      })

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: 'pending',
          toStatus: 'cancelled',
          changedBy: 'system',
          notes: 'Order acceptance timeout — automatically cancelled after 3 minutes',
        },
      })
    })

    this.logger.log(`Order ${orderId} cancelled due to acceptance timeout`)
  }
}
