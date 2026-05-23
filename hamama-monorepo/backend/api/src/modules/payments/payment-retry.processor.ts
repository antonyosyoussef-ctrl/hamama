/**
 * PaymentRetryProcessor — Story 15-1: Payment Retry — Automatic 3-Attempt Recovery
 *
 * BullMQ processor for the `payment-retry` queue.
 *
 * Handles Vodafone Cash / InstaPay webhook timeout retries:
 *   - Enqueued from PaymentsService.initiatePayment with delay=20000ms
 *   - Checks if payment webhook has been received (paymentStatus !== 'pending_payment')
 *   - If still pending and attempt < MAX_ATTEMPTS: re-enqueues with another 20s delay
 *   - On final attempt failure: calls OrdersService.failPayment() which:
 *       sets status=payment_failed, emits Socket.IO event, sends push notification,
 *       fires Sentry alert
 *
 * Queue is intentionally separate from cashout/order-timeout queues to
 * avoid priority conflicts (Story 15-1 Dev Notes).
 */
import { Processor, WorkerHost, InjectQueue } from '@nestjs/bullmq'
import { Logger, Injectable } from '@nestjs/common'
import { Job, Queue } from 'bullmq'
import { PrismaService } from '../../prisma/prisma.service'
import { OrdersService } from '../orders/orders.service'
import * as Sentry from '@sentry/node'

export const PAYMENT_RETRY_QUEUE = 'payment-retry'
export const PAYMENT_RETRY_MAX_ATTEMPTS = 3
export const PAYMENT_RETRY_DELAY_MS = 20_000

export interface PaymentRetryJobData {
  orderId: string
  paymentMethod: string
  attempt: number
}

@Injectable()
@Processor(PAYMENT_RETRY_QUEUE)
export class PaymentRetryProcessor extends WorkerHost {
  private readonly logger = new Logger(PaymentRetryProcessor.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
    @InjectQueue(PAYMENT_RETRY_QUEUE) private readonly retryQueue: Queue<PaymentRetryJobData>,
  ) {
    super()
  }

  async process(job: Job<PaymentRetryJobData>): Promise<void> {
    const { orderId, paymentMethod, attempt } = job.data

    this.logger.log(
      `[payment-retry] attempt=${attempt}/${PAYMENT_RETRY_MAX_ATTEMPTS} orderId=${orderId} method=${paymentMethod}`,
    )

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, paymentStatus: true, status: true },
    })

    if (!order) {
      this.logger.warn(`[payment-retry] Order ${orderId} not found — skipping`)
      return
    }

    // If payment was confirmed (or already failed by another code path) — no-op
    if (order.paymentStatus === 'payment_confirmed') {
      this.logger.log(`[payment-retry] Order ${orderId} already confirmed — no-op`)
      return
    }

    if (order.status === 'payment_failed' || order.status === 'cancelled') {
      this.logger.log(`[payment-retry] Order ${orderId} already in terminal status ${order.status} — no-op`)
      return
    }

    if (attempt < PAYMENT_RETRY_MAX_ATTEMPTS) {
      // Re-enqueue with incremented attempt and 20s delay
      await this.retryQueue.add(
        'check-payment',
        { orderId, paymentMethod, attempt: attempt + 1 },
        { delay: PAYMENT_RETRY_DELAY_MS },
      )
      this.logger.log(
        `[payment-retry] Order ${orderId} still pending — re-enqueued attempt ${attempt + 1}`,
      )
      return
    }

    // Final attempt exhausted — fail the order
    this.logger.warn(
      `[payment-retry] Order ${orderId} payment not confirmed after ${PAYMENT_RETRY_MAX_ATTEMPTS} attempts — failing`,
    )

    await this.ordersService.failPayment(orderId, paymentMethod)

    Sentry.captureMessage(
      `[payment-retry] Payment failed after ${PAYMENT_RETRY_MAX_ATTEMPTS} attempts`,
      {
        level: 'warning',
        tags: { orderId, paymentMethod },
      },
    )
  }
}
