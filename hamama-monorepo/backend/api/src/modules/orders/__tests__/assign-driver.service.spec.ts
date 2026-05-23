/**
 * Assign Driver Service Tests — Story 6.1: Driver Assignment & Multi-Stop Route Display
 *
 * Tests:
 * - Happy path: valid driver + ready order → assigns driver, builds route, emits event
 * - Driver not found → 404
 * - Driver not verified → 400
 * - Order not found → 404
 * - Order not in 'ready' status → 400
 * - Order already has driver → 409
 * - Driver zone mismatch → 400
 */
import { Test, TestingModule } from '@nestjs/testing'
import { NotFoundException, BadRequestException, ConflictException } from '@nestjs/common'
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
    user: { status: 'available' },
    ...overrides,
  }
}

function makeMerchant(overrides: Record<string, unknown> = {}) {
  return {
    id: MERCHANT_ID,
    name: 'محل النور',
    gpsLocation: null,
    ...overrides,
  }
}

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: ORDER_ID,
    status: 'ready',
    driverId: null,
    neighborhoodId: NBR_ID,
    deliveryFee: 15,
    items: [
      {
        merchantId: MERCHANT_ID,
        quantity: 2,
        merchant: makeMerchant(),
      },
    ],
    ...overrides,
  }
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('OrdersService — assignDriver (Story 6.1)', () => {
  let service: OrdersService
  let prisma: Record<string, any>
  let gateway: Record<string, any>

  beforeEach(async () => {
    prisma = {
      driver: { findUnique: jest.fn() },
      order: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      orderStatusHistory: { create: jest.fn() },
      orderPickupStop: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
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

  // ─── Happy Path ──────────────────────────────────────────────────────────────

  it('should assign driver, return route with stops, and emit assignment event', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver())
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.$queryRaw.mockResolvedValue([{ id: MERCHANT_ID, lat: 30.04, lng: 31.23 }])

    const result = await service.assignDriver(ORDER_ID, DRIVER_USER_ID)

    expect(result.orderId).toBe(ORDER_ID)
    expect(result.driverId).toBe(DRIVER_ID)
    expect(result.route.stops).toHaveLength(1)
    expect(result.route.stops[0]).toMatchObject({
      stopOrder: 1,
      merchantId: MERCHANT_ID,
      merchantName: 'محل النور',
      lat: 30.04,
      lng: 31.23,
    })
    expect(gateway.emitDriverNewAssignment).toHaveBeenCalledTimes(1)
    expect(gateway.emitDriverNewAssignment).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: ORDER_ID,
        driverId: DRIVER_ID,
      }),
    )
  })

  it('should set lat/lng to null when merchant GPS is missing', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver())
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.$queryRaw.mockResolvedValue([]) // no GPS rows

    const result = await service.assignDriver(ORDER_ID, DRIVER_USER_ID)

    expect(result.route.stops[0].lat).toBeNull()
    expect(result.route.stops[0].lng).toBeNull()
  })

  // ─── Eligibility Guards ──────────────────────────────────────────────────────

  it('should throw 404 when driver profile not found', async () => {
    prisma.driver.findUnique.mockResolvedValue(null)

    await expect(service.assignDriver(ORDER_ID, DRIVER_USER_ID)).rejects.toThrow(
      NotFoundException,
    )
  })

  it('should throw 400 when driver is not verified', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver({ isVerified: false }))

    await expect(service.assignDriver(ORDER_ID, DRIVER_USER_ID)).rejects.toThrow(
      BadRequestException,
    )
  })

  it('should throw 404 when order not found', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver())
    prisma.order.findUnique.mockResolvedValue(null)

    await expect(service.assignDriver(ORDER_ID, DRIVER_USER_ID)).rejects.toThrow(
      NotFoundException,
    )
  })

  it('should throw 400 when order is not in ready status', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver())
    prisma.order.findUnique.mockResolvedValue(makeOrder({ status: 'pending' }))

    await expect(service.assignDriver(ORDER_ID, DRIVER_USER_ID)).rejects.toThrow(
      BadRequestException,
    )
  })

  it('should throw 409 when order already has a driver assigned', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver())
    prisma.order.findUnique.mockResolvedValue(makeOrder({ driverId: 'other-driver-id' }))

    await expect(service.assignDriver(ORDER_ID, DRIVER_USER_ID)).rejects.toThrow(
      ConflictException,
    )
  })

  it('should throw 400 when driver zone does not match order neighborhood', async () => {
    prisma.driver.findUnique.mockResolvedValue(makeDriver({ neighborhoodId: 'other-nbr' }))
    prisma.order.findUnique.mockResolvedValue(makeOrder())

    await expect(service.assignDriver(ORDER_ID, DRIVER_USER_ID)).rejects.toThrow(
      BadRequestException,
    )
  })

  // ─── Route Sequencing ────────────────────────────────────────────────────────

  it('should produce stops in insertion order for multi-merchant order', async () => {
    const items = [
      { merchantId: 'm1', quantity: 2, merchant: { id: 'm1', name: 'محل ١', gpsLocation: null } },
      { merchantId: 'm2', quantity: 1, merchant: { id: 'm2', name: 'محل ٢', gpsLocation: null } },
      { merchantId: 'm3', quantity: 3, merchant: { id: 'm3', name: 'محل ٣', gpsLocation: null } },
    ]
    prisma.driver.findUnique.mockResolvedValue(makeDriver())
    prisma.order.findUnique.mockResolvedValue(makeOrder({ items }))
    prisma.$queryRaw.mockResolvedValue([])

    const result = await service.assignDriver(ORDER_ID, DRIVER_USER_ID)

    expect(result.route.stops).toHaveLength(3)
    expect(result.route.stops.map((s: any) => s.stopOrder)).toEqual([1, 2, 3])
  })
})
