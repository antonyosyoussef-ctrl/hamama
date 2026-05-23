/**
 * Orders Service Tests — Story 4.4: Order Cancellation Before Merchant Acceptance
 *
 * Tests: cancelOrder — ownership guard, status guard, COD payment cancellation,
 * digital payment refund_pending path, logger.warn for operations team.
 */
import { Test, TestingModule } from '@nestjs/testing'
import { NotFoundException, ConflictException } from '@nestjs/common'
import { OrdersService } from '../orders.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'

// ─── Test constants ───────────────────────────────────────────────────────────

const CUSTOMER_ID = 'cust-uuid-cancel-1'
const OTHER_CUSTOMER_ID = 'cust-uuid-other-1'
const ORDER_ID = 'order-uuid-cancel-1'

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: ORDER_ID,
    status: 'pending',
    customerId: CUSTOMER_ID,
    paymentMethod: 'cash_on_delivery',
    paymentStatus: 'pending_cash',
    ...overrides,
  }
}

// ─── Test suite ───────────────────────────────────────────────────────────────

describe('OrdersService — cancelOrder (Story 4.4)', () => {
  let service: OrdersService
  let prisma: Record<string, any>
  let fcmService: Record<string, any>

  beforeEach(async () => {
    prisma = {
      order: {
        findUnique: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      orderItem: { createMany: jest.fn() },
      orderStatusHistory: { create: jest.fn() },
      user: { findUnique: jest.fn().mockResolvedValue({ fcmToken: null }) },
      customerAddress: { findUnique: jest.fn() },
      product: { findMany: jest.fn(), findFirst: jest.fn() },
      $transaction: jest.fn((fn: (tx: any) => Promise<any>) => fn(prisma)),
    }

    fcmService = {
      sendToToken: jest.fn().mockResolvedValue(true),
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: FcmService, useValue: fcmService },
      ],
    }).compile()

    service = module.get<OrdersService>(OrdersService)
  })

  // ─── AC3 + AC4: Happy path — COD ──────────────────────────────────────────

  it('should cancel a pending COD order → status cancelled, paymentStatus cancelled', async () => {
    const order = makeOrder({ paymentMethod: 'cash_on_delivery', paymentStatus: 'pending_cash' })
    prisma.order.findUnique.mockResolvedValue(order)
    prisma.order.update.mockResolvedValue({ ...order, status: 'cancelled', paymentStatus: 'cancelled' })
    prisma.orderStatusHistory.create.mockResolvedValue({})

    const result = await service.cancelOrder(ORDER_ID, CUSTOMER_ID)

    expect(result).toEqual({ orderId: ORDER_ID, status: 'cancelled' })

    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ORDER_ID },
        data: expect.objectContaining({ status: 'cancelled', paymentStatus: 'cancelled' }),
      }),
    )

    expect(prisma.orderStatusHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          orderId: ORDER_ID,
          fromStatus: 'pending',
          toStatus: 'cancelled',
          changedBy: CUSTOMER_ID,
        }),
      }),
    )
  })

  // ─── AC5: Happy path — digital payment (pending_payment) ──────────────────

  it('should cancel a pending digital order → paymentStatus refund_pending, logger.warn called', async () => {
    const order = makeOrder({ paymentMethod: 'vodafone_cash', paymentStatus: 'pending_payment' })
    prisma.order.findUnique.mockResolvedValue(order)
    prisma.order.update.mockResolvedValue({ ...order, status: 'cancelled', paymentStatus: 'refund_pending' })
    prisma.orderStatusHistory.create.mockResolvedValue({})

    const warnSpy = jest.spyOn((service as any).logger, 'warn').mockImplementation(() => {})

    const result = await service.cancelOrder(ORDER_ID, CUSTOMER_ID)

    expect(result).toEqual({ orderId: ORDER_ID, status: 'cancelled' })

    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'cancelled', paymentStatus: 'refund_pending' }),
      }),
    )

    expect(warnSpy).toHaveBeenCalledWith(
      'Digital payment void required',
      expect.objectContaining({ orderId: ORDER_ID, paymentMethod: 'vodafone_cash' }),
    )
  })

  it('should set refund_pending for instapay orders too', async () => {
    const order = makeOrder({ paymentMethod: 'instapay', paymentStatus: 'paid' })
    prisma.order.findUnique.mockResolvedValue(order)
    prisma.order.update.mockResolvedValue({ ...order, status: 'cancelled', paymentStatus: 'refund_pending' })
    prisma.orderStatusHistory.create.mockResolvedValue({})

    jest.spyOn((service as any).logger, 'warn').mockImplementation(() => {})

    const result = await service.cancelOrder(ORDER_ID, CUSTOMER_ID)

    expect(result.status).toBe('cancelled')
    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ paymentStatus: 'refund_pending' }),
      }),
    )
  })

  // ─── AC3: Status guard — 409 ──────────────────────────────────────────────

  it('should throw ConflictException with ORDER_NOT_CANCELLABLE when status is accepted', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder({ status: 'accepted' }))

    await expect(service.cancelOrder(ORDER_ID, CUSTOMER_ID)).rejects.toThrow(ConflictException)

    try {
      await service.cancelOrder(ORDER_ID, CUSTOMER_ID)
    } catch (err: any) {
      expect(err.response.code).toBe('ORDER_NOT_CANCELLABLE')
    }
  })

  it('should throw ConflictException when status is delivered', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder({ status: 'delivered' }))
    await expect(service.cancelOrder(ORDER_ID, CUSTOMER_ID)).rejects.toThrow(ConflictException)
  })

  // ─── AC3: Ownership guard — 404 ───────────────────────────────────────────

  it('should throw NotFoundException with ORDER_NOT_FOUND when customerId does not match', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder({ customerId: OTHER_CUSTOMER_ID }))

    await expect(service.cancelOrder(ORDER_ID, CUSTOMER_ID)).rejects.toThrow(NotFoundException)

    try {
      await service.cancelOrder(ORDER_ID, CUSTOMER_ID)
    } catch (err: any) {
      expect(err.response.code).toBe('ORDER_NOT_FOUND')
    }
  })

  // ─── AC3: Order not found — 404 ───────────────────────────────────────────

  it('should throw NotFoundException with ORDER_NOT_FOUND when order does not exist', async () => {
    prisma.order.findUnique.mockResolvedValue(null)

    await expect(service.cancelOrder(ORDER_ID, CUSTOMER_ID)).rejects.toThrow(NotFoundException)

    try {
      await service.cancelOrder(ORDER_ID, CUSTOMER_ID)
    } catch (err: any) {
      expect(err.response.code).toBe('ORDER_NOT_FOUND')
    }
  })
})
