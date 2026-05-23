/**
 * ScheduledOrdersService Unit Tests — Story 11.2
 *
 * Uses Jest with mocked PrismaService, FcmService, and OrdersService.
 * Covers: create (valid/too-soon/too-far), cancel, updateTime,
 *         triggerDueOrders cron, recurring re-creation logic.
 */
// Mock @nestjs/schedule before any imports so the missing `cron` dep doesn't break module load
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => {},
  CronExpression: { EVERY_5_MINUTES: '*/5 * * * *' },
  SchedulerRegistry: jest.fn(),
}))

import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException, NotFoundException } from '@nestjs/common'
import { ScheduledOrdersService } from '../scheduled-orders.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'
import { OrdersService } from '../../orders/orders.service'

// ─── Mock builders ────────────────────────────────────────────────────────────

function makeAddress(overrides = {}) {
  return {
    id: 'addr-1',
    customerId: 'user-1',
    neighborhoodId: 'hood-1',
    label: 'Home',
    fullAddress: '5 Test Street',
    lat: 30.1,
    lng: 31.2,
    ...overrides,
  }
}

function makeScheduledOrder(overrides = {}) {
  const base = {
    id: 'sched-1',
    userId: 'user-1',
    cartSnapshot: [],
    deliveryAddress: {},
    paymentMethod: 'cash_on_delivery',
    scheduledFor: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2h ahead
    isRecurring: false,
    recurringDayOfWeek: null,
    status: 'pending',
    triggeredOrderId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
  return base
}

// ─── Test suite ───────────────────────────────────────────────────────────────

describe('ScheduledOrdersService', () => {
  let service: ScheduledOrdersService
  let prisma: jest.Mocked<PrismaService>
  let fcm: jest.Mocked<FcmService>
  let ordersService: jest.Mocked<OrdersService>

  beforeEach(async () => {
    const prismaFactory = {
      provide: PrismaService,
      useValue: {
        customerAddress: {
          findUnique: jest.fn(),
        },
        scheduledOrder: {
          create: jest.fn(),
          findMany: jest.fn(),
          findUnique: jest.fn(),
          update: jest.fn(),
          updateMany: jest.fn(),
        },
        user: {
          findUnique: jest.fn(),
        },
      },
    }

    const fcmFactory = {
      provide: FcmService,
      useValue: {
        sendToUser: jest.fn(),
        sendToToken: jest.fn(),
      },
    }

    const ordersFactory = {
      provide: OrdersService,
      useValue: {
        createOrder: jest.fn(),
      },
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScheduledOrdersService,
        prismaFactory,
        fcmFactory,
        ordersFactory,
      ],
    }).compile()

    service = module.get<ScheduledOrdersService>(ScheduledOrdersService)
    prisma = module.get(PrismaService) as jest.Mocked<PrismaService>
    fcm = module.get(FcmService) as jest.Mocked<FcmService>
    ordersService = module.get(OrdersService) as jest.Mocked<OrdersService>
  })

  // ─── create() ───────────────────────────────────────────────────────────────

  describe('create()', () => {
    const validDto = {
      items: [{ productId: 'p1', merchantId: 'm1', quantity: 2, unitPrice: 10, productName: 'Tea' }],
      deliveryAddressId: 'addr-1',
      paymentMethod: 'cash_on_delivery' as const,
      neighborhoodId: 'hood-1',
      scheduledFor: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // 2h ahead
      isRecurring: false,
    }

    it('creates a scheduled order for valid input', async () => {
      const address = makeAddress()
      const record = makeScheduledOrder()
      ;(prisma.customerAddress.findUnique as jest.Mock).mockResolvedValue(address)
      ;(prisma.scheduledOrder.create as jest.Mock).mockResolvedValue(record)

      const result = await service.create(validDto, 'user-1')

      expect(prisma.scheduledOrder.create).toHaveBeenCalledTimes(1)
      expect(result.id).toBe('sched-1')
      expect(result.status).toBe('pending')
    })

    it('throws SCHEDULED_TIME_TOO_SOON when scheduledFor < 1h from now', async () => {
      const dto = { ...validDto, scheduledFor: new Date(Date.now() + 10 * 60 * 1000).toISOString() }
      ;(prisma.customerAddress.findUnique as jest.Mock).mockResolvedValue(makeAddress())

      await expect(service.create(dto, 'user-1')).rejects.toThrow(BadRequestException)
      await expect(service.create(dto, 'user-1')).rejects.toMatchObject({
        response: { code: 'SCHEDULED_TIME_TOO_SOON' },
      })
    })

    it('throws SCHEDULED_TIME_TOO_FAR when scheduledFor > 7 days from now', async () => {
      const dto = { ...validDto, scheduledFor: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString() }
      ;(prisma.customerAddress.findUnique as jest.Mock).mockResolvedValue(makeAddress())

      await expect(service.create(dto, 'user-1')).rejects.toThrow(BadRequestException)
      await expect(service.create(dto, 'user-1')).rejects.toMatchObject({
        response: { code: 'SCHEDULED_TIME_TOO_FAR' },
      })
    })

    it('throws INVALID_DELIVERY_ADDRESS when address not owned by user', async () => {
      ;(prisma.customerAddress.findUnique as jest.Mock).mockResolvedValue(makeAddress({ customerId: 'other-user' }))

      await expect(service.create(validDto, 'user-1')).rejects.toThrow(BadRequestException)
    })

    it('sets recurringDayOfWeek when isRecurring=true', async () => {
      const dto = { ...validDto, isRecurring: true }
      const address = makeAddress()
      const scheduledFor = new Date(validDto.scheduledFor)
      const expectedDay = scheduledFor.getDay()
      const record = makeScheduledOrder({ isRecurring: true, recurringDayOfWeek: expectedDay })

      ;(prisma.customerAddress.findUnique as jest.Mock).mockResolvedValue(address)
      ;(prisma.scheduledOrder.create as jest.Mock).mockResolvedValue(record)

      const result = await service.create(dto, 'user-1')

      const createCall = (prisma.scheduledOrder.create as jest.Mock).mock.calls[0][0]
      expect(createCall.data.recurringDayOfWeek).toBe(expectedDay)
      expect(createCall.data.isRecurring).toBe(true)
    })
  })

  // ─── cancel() ───────────────────────────────────────────────────────────────

  describe('cancel()', () => {
    it('cancels a pending order belonging to the user', async () => {
      const record = makeScheduledOrder()
      ;(prisma.scheduledOrder.findUnique as jest.Mock).mockResolvedValue(record)
      ;(prisma.scheduledOrder.update as jest.Mock).mockResolvedValue({ ...record, status: 'cancelled' })

      const result = await service.cancel('sched-1', 'user-1')
      expect(result.status).toBe('cancelled')
    })

    it('throws NotFoundException when order not found', async () => {
      ;(prisma.scheduledOrder.findUnique as jest.Mock).mockResolvedValue(null)

      await expect(service.cancel('missing-id', 'user-1')).rejects.toThrow(NotFoundException)
    })

    it('throws NotFoundException when order belongs to different user', async () => {
      ;(prisma.scheduledOrder.findUnique as jest.Mock).mockResolvedValue(makeScheduledOrder({ userId: 'other-user' }))

      await expect(service.cancel('sched-1', 'user-1')).rejects.toThrow(NotFoundException)
    })

    it('throws BadRequestException when order is already triggered/cancelled', async () => {
      ;(prisma.scheduledOrder.findUnique as jest.Mock).mockResolvedValue(makeScheduledOrder({ status: 'triggered' }))

      await expect(service.cancel('sched-1', 'user-1')).rejects.toThrow(BadRequestException)
    })
  })

  // ─── updateTime() ────────────────────────────────────────────────────────────

  describe('updateTime()', () => {
    it('updates scheduledFor for a pending order', async () => {
      const newTime = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString()
      const existing = makeScheduledOrder()
      const updated = makeScheduledOrder({ scheduledFor: new Date(newTime) })

      ;(prisma.scheduledOrder.findUnique as jest.Mock).mockResolvedValue(existing)
      ;(prisma.scheduledOrder.update as jest.Mock).mockResolvedValue(updated)

      const result = await service.updateTime('sched-1', { scheduledFor: newTime }, 'user-1')
      expect(result.id).toBe('sched-1')
      expect(prisma.scheduledOrder.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'sched-1' },
        }),
      )
    })

    it('rejects a too-soon update time', async () => {
      const tooSoon = new Date(Date.now() + 30 * 60 * 1000).toISOString()
      ;(prisma.scheduledOrder.findUnique as jest.Mock).mockResolvedValue(makeScheduledOrder())

      await expect(service.updateTime('sched-1', { scheduledFor: tooSoon }, 'user-1'))
        .rejects.toThrow(BadRequestException)
    })
  })

  // ─── triggerDueOrders() (cron) ───────────────────────────────────────────────

  describe('triggerDueOrders()', () => {
    it('triggers a due pending order and creates real order', async () => {
      const dueOrder = makeScheduledOrder({
        cartSnapshot: [{ productId: 'p1', merchantId: 'm1', quantity: 1, unitPrice: 20, productName: 'Tea' }],
        deliveryAddress: { id: 'addr-1', neighborhoodId: 'hood-1', lat: 30, lng: 31, label: 'Home', fullAddress: '5 Test' },
        paymentMethod: 'cash_on_delivery',
        user: { id: 'user-1', fcmToken: 'fcm-token-123' },
      })
      ;(prisma.scheduledOrder.findMany as jest.Mock).mockResolvedValue([dueOrder])
      ;(prisma.scheduledOrder.updateMany as jest.Mock).mockResolvedValue({ count: 1 })
      ;(ordersService.createOrder as jest.Mock).mockResolvedValue({ id: 'order-99', orderId: 'order-99' })
      ;(prisma.scheduledOrder.update as jest.Mock).mockResolvedValue({ ...dueOrder, status: 'triggered', triggeredOrderId: 'order-99' })
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({ fcmToken: 'fcm-token-123' })

      await service.triggerDueOrders()

      expect(ordersService.createOrder).toHaveBeenCalledTimes(1)
      expect(prisma.scheduledOrder.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'sched-1' },
          data: expect.objectContaining({ triggeredOrderId: 'order-99' }),
        }),
      )
    })

    it('marks as triggered and sends FCM on trigger failure', async () => {
      const dueOrder = makeScheduledOrder({
        cartSnapshot: [{ productId: 'p1', merchantId: 'm1', quantity: 1, unitPrice: 20, productName: 'Tea' }],
        deliveryAddress: { id: 'addr-1', neighborhoodId: 'hood-1', lat: 30, lng: 31, label: 'Home', fullAddress: '5 Test' },
        paymentMethod: 'cash_on_delivery',
        user: { id: 'user-1', fcmToken: 'fcm-token-123' },
      })
      ;(prisma.scheduledOrder.findMany as jest.Mock).mockResolvedValue([dueOrder])
      ;(prisma.scheduledOrder.updateMany as jest.Mock).mockResolvedValue({ count: 1 })
      ;(ordersService.createOrder as jest.Mock).mockRejectedValue(new Error('Out of stock'))
      ;(prisma.scheduledOrder.update as jest.Mock).mockResolvedValue({ ...dueOrder, status: 'triggered' })
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({ fcmToken: 'fcm-token-123' })

      await service.triggerDueOrders()

      // Status was already set to 'triggered' atomically via updateMany — no further update.
      // FCM failure notification should be sent.
      expect(fcm.sendToToken).toHaveBeenCalled()
    })

    it('creates next week ScheduledOrder for recurring after trigger', async () => {
      const dueOrder = makeScheduledOrder({
        isRecurring: true,
        recurringDayOfWeek: new Date().getDay(), // today's weekday
        cartSnapshot: [{ productId: 'p1', merchantId: 'm1', quantity: 1, unitPrice: 20, productName: 'Tea' }],
        deliveryAddress: { id: 'addr-1', neighborhoodId: 'hood-1', lat: 30, lng: 31, label: 'Home', fullAddress: '5 Test' },
        paymentMethod: 'cash_on_delivery',
        scheduledFor: new Date(Date.now() + 10 * 60 * 1000), // nearly due
        user: { id: 'user-1', fcmToken: null },
      })
      ;(prisma.scheduledOrder.findMany as jest.Mock).mockResolvedValue([dueOrder])
      ;(prisma.scheduledOrder.updateMany as jest.Mock).mockResolvedValue({ count: 1 })
      ;(ordersService.createOrder as jest.Mock).mockResolvedValue({ id: 'order-99', orderId: 'order-99' })
      ;(prisma.scheduledOrder.update as jest.Mock).mockResolvedValue({ ...dueOrder, status: 'triggered' })
      ;(prisma.scheduledOrder.create as jest.Mock).mockResolvedValue(makeScheduledOrder({ isRecurring: true }))
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({ fcmToken: null })

      await service.triggerDueOrders()

      // Should create the next recurrence
      expect(prisma.scheduledOrder.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ isRecurring: true }),
        }),
      )
    })
  })
})
