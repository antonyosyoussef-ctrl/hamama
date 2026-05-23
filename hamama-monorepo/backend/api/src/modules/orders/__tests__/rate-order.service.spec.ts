/**
 * Rate Order Service Tests — Story 7.2: One-Tap Emoji Rating Flow
 *
 * Tests:
 * 1.  Happy path — creates rating, updates driver average + count, triggers tier evaluation
 * 2.  Order not found → 404
 * 3.  Ownership violation → 404 (disguised as not-found)
 * 4.  Order not in 'delivered' status → 400
 * 5.  Order already rated (duplicate) → 409
 * 6.  No driver on order → 400
 * 7.  Driver record missing inside transaction → 400
 * 8.  First-ever driver rating — average initialised from zero correctly
 * 9.  Optional review field persisted when provided
 * 10. Tier evaluation failure does NOT fail the rating request
 */
import { Test, TestingModule } from '@nestjs/testing'
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common'
import { OrdersService } from '../orders.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'
import { StorageService } from '../../storage/storage.service'
import { OrdersGateway } from '../orders.gateway'
import { DriverTierService } from '../../driver/driver-tier.service'

// ─── Constants ────────────────────────────────────────────────────────────────

const CUSTOMER_USER_ID = 'customer-uuid'
const DRIVER_ID = 'driver-uuid'
const ORDER_ID = 'order-uuid'

// ─── Mock helpers ─────────────────────────────────────────────────────────────

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: ORDER_ID,
    status: 'delivered',
    customerId: CUSTOMER_USER_ID,
    driverId: DRIVER_ID,
    rating: null,           // no existing rating
    ...overrides,
  }
}

function makeDriver(overrides: Record<string, unknown> = {}) {
  return {
    id: DRIVER_ID,
    avgRating: 4.5,
    ratedDeliveryCount: 20,
    ...overrides,
  }
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('OrdersService — rateOrder (Story 7.2)', () => {
  let service: OrdersService
  let prisma: Record<string, any>
  let driverTierService: Record<string, any>

  beforeEach(async () => {
    prisma = {
      order: { findUnique: jest.fn() },
      orderRating: { create: jest.fn().mockResolvedValue({}) },
      driver: {
        findUnique: jest.fn().mockResolvedValue(makeDriver()),
        update: jest.fn().mockImplementation(({ data }) =>
          Promise.resolve({ avgRating: data.avgRating, ratedDeliveryCount: data.ratedDeliveryCount }),
        ),
      },
      $transaction: jest.fn((fn: (tx: any) => Promise<any>) => fn(prisma)),
    }

    driverTierService = {
      evaluateTier: jest.fn().mockResolvedValue(undefined),
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: FcmService, useValue: { sendToToken: jest.fn() } },
        { provide: StorageService, useValue: { uploadFile: jest.fn(), getSignedUrl: jest.fn() } },
        { provide: OrdersGateway, useValue: { emitStatusChanged: jest.fn() } },
        { provide: DriverTierService, useValue: driverTierService },
      ],
    }).compile()

    service = module.get<OrdersService>(OrdersService)
  })

  // ─── 1. Happy path ───────────────────────────────────────────────────────────

  it('happy path — creates rating and returns updated driver metrics', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())

    const result = await service.rateOrder(ORDER_ID, CUSTOMER_USER_ID, { value: 5 })

    expect(result.orderId).toBe(ORDER_ID)
    expect(result.value).toBe(5)
    expect(typeof result.driverAvgRating).toBe('number')
    expect(typeof result.driverRatedDeliveryCount).toBe('number')

    // Rating record created
    expect(prisma.orderRating.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          orderId: ORDER_ID,
          customerId: CUSTOMER_USER_ID,
          driverId: DRIVER_ID,
          value: 5,
        }),
      }),
    )

    // Driver metrics updated
    expect(prisma.driver.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: DRIVER_ID },
        data: expect.objectContaining({
          ratedDeliveryCount: 21,
        }),
      }),
    )
  })

  it('happy path — triggers tier evaluation after persisting rating', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())

    await service.rateOrder(ORDER_ID, CUSTOMER_USER_ID, { value: 4 })

    // evaluateTier is called asynchronously — wait for microtasks
    await Promise.resolve()
    expect(driverTierService.evaluateTier).toHaveBeenCalledWith(DRIVER_ID)
  })

  // ─── 2. Order not found ──────────────────────────────────────────────────────

  it('throws NotFoundException when order does not exist', async () => {
    prisma.order.findUnique.mockResolvedValue(null)

    await expect(
      service.rateOrder(ORDER_ID, CUSTOMER_USER_ID, { value: 3 }),
    ).rejects.toThrow(NotFoundException)
  })

  // ─── 3. Ownership violation ──────────────────────────────────────────────────

  it('throws NotFoundException for ownership violation (disguised as not-found)', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder({ customerId: 'other-customer-uuid' }))

    await expect(
      service.rateOrder(ORDER_ID, CUSTOMER_USER_ID, { value: 3 }),
    ).rejects.toThrow(NotFoundException)
  })

  // ─── 4. Order not delivered ──────────────────────────────────────────────────

  it('throws BadRequestException when order is not delivered', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder({ status: 'picked_up' }))

    await expect(
      service.rateOrder(ORDER_ID, CUSTOMER_USER_ID, { value: 5 }),
    ).rejects.toThrow(BadRequestException)
  })

  // ─── 5. Duplicate rating ─────────────────────────────────────────────────────

  it('throws ConflictException when order is already rated', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeOrder({ rating: { id: 'existing-rating-uuid', value: 4 } }),
    )

    await expect(
      service.rateOrder(ORDER_ID, CUSTOMER_USER_ID, { value: 5 }),
    ).rejects.toThrow(ConflictException)
  })

  // ─── 6. No driver on order ───────────────────────────────────────────────────

  it('throws BadRequestException when order has no driverId', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder({ driverId: null }))

    await expect(
      service.rateOrder(ORDER_ID, CUSTOMER_USER_ID, { value: 4 }),
    ).rejects.toThrow(BadRequestException)
  })

  // ─── 7. Driver record missing inside transaction ─────────────────────────────

  it('throws BadRequestException when driver record cannot be found in transaction', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.driver.findUnique.mockResolvedValue(null)

    await expect(
      service.rateOrder(ORDER_ID, CUSTOMER_USER_ID, { value: 4 }),
    ).rejects.toThrow(BadRequestException)
  })

  // ─── 8. First-ever driver rating — avg initialised from zero ─────────────────

  it('correctly initialises average when ratedDeliveryCount is 0', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.driver.findUnique.mockResolvedValue(
      makeDriver({ avgRating: null, ratedDeliveryCount: 0 }),
    )

    await service.rateOrder(ORDER_ID, CUSTOMER_USER_ID, { value: 5 })

    expect(prisma.driver.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          avgRating: 5,
          ratedDeliveryCount: 1,
        }),
      }),
    )
  })

  // ─── 9. Optional review persisted ────────────────────────────────────────────

  it('persists optional review when provided', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())

    await service.rateOrder(ORDER_ID, CUSTOMER_USER_ID, {
      value: 4,
      review: 'توصيل سريع وممتاز',
    })

    expect(prisma.orderRating.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          review: 'توصيل سريع وممتاز',
        }),
      }),
    )
  })

  // ─── 10. Tier evaluation failure does not fail the rating ─────────────────────

  it('succeeds even when tier evaluation rejects', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    driverTierService.evaluateTier.mockRejectedValue(new Error('tier service down'))

    // Should not throw
    await expect(
      service.rateOrder(ORDER_ID, CUSTOMER_USER_ID, { value: 4 }),
    ).resolves.toBeDefined()
  })
})
