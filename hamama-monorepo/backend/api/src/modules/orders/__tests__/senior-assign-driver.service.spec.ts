/**
 * Unit Tests — OrdersService.assignDriver — Story 7.5 AC3
 *
 * Senior customers must only receive drivers who are:
 *   1. isVerified = true  (already enforced by existing guard)
 *   2. avgRating >= 4.9   (new hard filter — Story 7.5 AC3)
 *
 * Also covers AC4: seniorNote is present in the returned DriverRoute.
 */
import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException } from '@nestjs/common'
import { OrdersService } from '../orders.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'
import { OrdersGateway } from '../orders.gateway'

// ─── Constants ────────────────────────────────────────────────────────────────

const DRIVER_USER_ID = 'driver-user-uuid'
const DRIVER_ID = 'driver-uuid'
const ORDER_ID = 'order-uuid'
const MERCHANT_ID = 'merchant-uuid'
const NBR_ID = 'nbr-uuid'

// ─── Mock helpers ─────────────────────────────────────────────────────────────

function makeDriver(overrides: Record<string, unknown> = {}) {
  return {
    id: DRIVER_ID,
    userId: DRIVER_USER_ID,
    isVerified: true,
    neighborhoodId: NBR_ID,
    tier: 'vip',
    avgRating: 4.95,
    user: { status: 'available' },
    ...overrides,
  }
}

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: ORDER_ID,
    status: 'ready',
    driverId: null,
    neighborhoodId: NBR_ID,
    customerId: 'customer-uuid',
    deliveryFee: 15,
    items: [
      {
        merchantId: MERCHANT_ID,
        quantity: 2,
        merchant: { id: MERCHANT_ID, name: 'محل النور', gpsLocation: null },
      },
    ],
    customer: { isSenior: true },
    ...overrides,
  }
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('OrdersService — assignDriver — Story 7.5 Senior Hard Filter (AC3 + AC4)', () => {
  let service: OrdersService
  let prisma: Record<string, any>
  let gateway: Record<string, any>

  beforeEach(async () => {
    prisma = {
      driver: { findUnique: jest.fn() },
      order: { findUnique: jest.fn(), update: jest.fn() },
      orderStatusHistory: { create: jest.fn() },
      orderPickupStop: { createMany: jest.fn() },
      $transaction: jest.fn((fn: (tx: any) => Promise<any>) => fn(prisma)),
      $queryRaw: jest.fn().mockResolvedValue([]),
    }

    gateway = {
      emitDriverNewAssignment: jest.fn(),
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: FcmService, useValue: { sendToToken: jest.fn() } },
        { provide: OrdersGateway, useValue: gateway },
      ],
    }).compile()

    service = module.get<OrdersService>(OrdersService)
  })

  // ─── AC3: Hard eligibility ────────────────────────────────────────────────

  it('AC3 — rejects driver with avgRating < 4.9 for senior customer', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver({ avgRating: 4.8 }))
    prisma.order.findUnique.mockResolvedValue(makeOrder())

    await expect(service.assignDriver(ORDER_ID, DRIVER_USER_ID)).rejects.toThrow(
      BadRequestException,
    )
  })

  it('AC3 — rejects driver with null avgRating for senior customer', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver({ avgRating: null }))
    prisma.order.findUnique.mockResolvedValue(makeOrder())

    await expect(service.assignDriver(ORDER_ID, DRIVER_USER_ID)).rejects.toThrow(
      BadRequestException,
    )
  })

  it('AC3 — allows driver with avgRating exactly 4.9 for senior customer', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver({ avgRating: 4.9 }))
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.$queryRaw.mockResolvedValue([])

    const result = await service.assignDriver(ORDER_ID, DRIVER_USER_ID)

    expect(result.orderId).toBe(ORDER_ID)
  })

  it('AC3 — allows driver with avgRating > 4.9 for senior customer', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver({ avgRating: 5.0 }))
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.$queryRaw.mockResolvedValue([])

    const result = await service.assignDriver(ORDER_ID, DRIVER_USER_ID)

    expect(result.orderId).toBe(ORDER_ID)
  })

  it('AC3 — non-senior customer: driver with any rating is allowed', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver({ avgRating: 3.5 }))
    prisma.order.findUnique.mockResolvedValue(makeOrder({ customer: { isSenior: false } }))
    prisma.$queryRaw.mockResolvedValue([])

    const result = await service.assignDriver(ORDER_ID, DRIVER_USER_ID)

    expect(result.orderId).toBe(ORDER_ID)
  })

  it('AC3 — DRIVER_NOT_ELIGIBLE_FOR_SENIOR error code is returned', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver({ avgRating: 4.7 }))
    prisma.order.findUnique.mockResolvedValue(makeOrder())

    await expect(service.assignDriver(ORDER_ID, DRIVER_USER_ID)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'DRIVER_NOT_ELIGIBLE_FOR_SENIOR' }),
    })
  })

  // ─── AC4: Senior note in route ────────────────────────────────────────────

  it('AC4 — route includes seniorNote for senior customer', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver({ avgRating: 4.95 }))
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.$queryRaw.mockResolvedValue([])

    const result = await service.assignDriver(ORDER_ID, DRIVER_USER_ID)

    expect(result.route.seniorNote).toBe('عميل كبير سن - اطرق الباب بهدوء')
  })

  it('AC4 — route does NOT include seniorNote for non-senior customer', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver({ avgRating: 4.5 }))
    prisma.order.findUnique.mockResolvedValue(makeOrder({ customer: { isSenior: false } }))
    prisma.$queryRaw.mockResolvedValue([])

    const result = await service.assignDriver(ORDER_ID, DRIVER_USER_ID)

    expect(result.route.seniorNote).toBeUndefined()
  })
})
