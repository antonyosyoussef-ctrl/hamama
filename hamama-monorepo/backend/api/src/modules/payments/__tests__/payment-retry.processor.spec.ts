/**
 * PaymentRetryProcessor Unit Tests — Story 15-1
 *
 * Tests the BullMQ processor that checks if payment was confirmed
 * and retries / fails the order accordingly.
 */

jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => {},
  CronExpression: { EVERY_5_MINUTES: '*/5 * * * *' },
}))

jest.mock('@sentry/node', () => ({ captureMessage: jest.fn() }))

import { Test, TestingModule } from '@nestjs/testing'
import { PaymentRetryProcessor, PAYMENT_RETRY_QUEUE, PAYMENT_RETRY_MAX_ATTEMPTS } from '../payment-retry.processor'
import { PrismaService } from '../../../prisma/prisma.service'
import { OrdersService } from '../../orders/orders.service'
import { getQueueToken } from '@nestjs/bullmq'
import type { Job } from 'bullmq'
import * as Sentry from '@sentry/node'

const mockRetryQueue = {
  add: jest.fn(),
}

describe('PaymentRetryProcessor', () => {
  let processor: PaymentRetryProcessor
  let prisma: jest.Mocked<Pick<PrismaService, 'order'>>
  let ordersService: jest.Mocked<Pick<OrdersService, 'failPayment'>>

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentRetryProcessor,
        {
          provide: PrismaService,
          useValue: {
            order: { findUnique: jest.fn() },
          },
        },
        {
          provide: OrdersService,
          useValue: { failPayment: jest.fn() },
        },
        {
          provide: getQueueToken(PAYMENT_RETRY_QUEUE),
          useValue: mockRetryQueue,
        },
      ],
    }).compile()

    processor = module.get<PaymentRetryProcessor>(PaymentRetryProcessor)
    prisma = module.get(PrismaService)
    ordersService = module.get(OrdersService)
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  function makeJob(data: { orderId: string; paymentMethod: string; attempt: number }): Job {
    return { data } as Job
  }

  describe('process()', () => {
    it('does nothing if order not found', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue(null)

      await processor.process(makeJob({ orderId: 'x', paymentMethod: 'vodafone_cash', attempt: 1 }))

      expect(mockRetryQueue.add).not.toHaveBeenCalled()
      expect(ordersService.failPayment).not.toHaveBeenCalled()
    })

    it('no-ops if payment already confirmed', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({
        id: 'order-1', paymentStatus: 'payment_confirmed', status: 'pending',
      })

      await processor.process(makeJob({ orderId: 'order-1', paymentMethod: 'vodafone_cash', attempt: 1 }))

      expect(mockRetryQueue.add).not.toHaveBeenCalled()
      expect(ordersService.failPayment).not.toHaveBeenCalled()
    })

    it('no-ops if order is already in terminal payment_failed status', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({
        id: 'order-1', paymentStatus: 'payment_failed', status: 'payment_failed',
      })

      await processor.process(makeJob({ orderId: 'order-1', paymentMethod: 'vodafone_cash', attempt: 1 }))

      expect(mockRetryQueue.add).not.toHaveBeenCalled()
      expect(ordersService.failPayment).not.toHaveBeenCalled()
    })

    it('re-enqueues with incremented attempt when payment still pending (attempt 1)', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({
        id: 'order-2', paymentStatus: 'pending_payment', status: 'pending',
      })

      await processor.process(makeJob({ orderId: 'order-2', paymentMethod: 'vodafone_cash', attempt: 1 }))

      expect(mockRetryQueue.add).toHaveBeenCalledWith(
        'check-payment',
        { orderId: 'order-2', paymentMethod: 'vodafone_cash', attempt: 2 },
        { delay: 20000 },
      )
      expect(ordersService.failPayment).not.toHaveBeenCalled()
    })

    it('re-enqueues with incremented attempt when payment still pending (attempt 2)', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({
        id: 'order-3', paymentStatus: 'pending_payment', status: 'pending',
      })

      await processor.process(makeJob({ orderId: 'order-3', paymentMethod: 'instapay', attempt: 2 }))

      expect(mockRetryQueue.add).toHaveBeenCalledWith(
        'check-payment',
        { orderId: 'order-3', paymentMethod: 'instapay', attempt: 3 },
        { delay: 20000 },
      )
    })

    it(`calls failPayment and Sentry on final attempt (attempt ${PAYMENT_RETRY_MAX_ATTEMPTS})`, async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({
        id: 'order-4', paymentStatus: 'pending_payment', status: 'pending',
      })
      ;(ordersService.failPayment as jest.Mock).mockResolvedValue(undefined)

      await processor.process(
        makeJob({ orderId: 'order-4', paymentMethod: 'vodafone_cash', attempt: PAYMENT_RETRY_MAX_ATTEMPTS }),
      )

      expect(ordersService.failPayment).toHaveBeenCalledWith('order-4', 'vodafone_cash')
      expect(mockRetryQueue.add).not.toHaveBeenCalled()
      expect(Sentry.captureMessage).toHaveBeenCalled()
    })
  })
})
