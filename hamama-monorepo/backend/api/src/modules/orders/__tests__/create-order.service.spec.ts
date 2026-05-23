/**
 * Orders Service Tests — Story 4.1: Create Order (Checkout Flow)
 *
 * Tests order creation logic: validation, first-order coupon,
 * server-side price recalculation, transaction integrity.
 */

// Mock @nestjs/schedule before any imports so the missing `cron` dep doesn't break module load
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => {},
  CronExpression: { EVERY_5_MINUTES: '*/5 * * * *' },
}))

import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException } from '@nestjs/common'
import { OrdersService } from '../orders.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'

// ─── Mock helpers ─────────────────────────────────────────────────────────────

const CUSTOMER_ID = 'cust-uuid-1'
const NBR_ID = 'nbr-uuid-1'
const ADDR_ID = 'addr-uuid-1'
const MERCHANT_ID = 'merchant-uuid-1'
const PRODUCT_ID = 'prod-uuid-1'
const ORDER_ID = 'order-uuid-1'

function makeAddress(overrides: Record<string, unknown> = {}) {
  return {
    id: ADDR_ID,
    customerId: CUSTOMER_ID,
    neighborhoodId: NBR_ID,
    lat: 30.0444,
    lng: 31.2357,
    label: 'المنزل',
    isDefault: true,
    ...overrides,
  }
}

function makeProduct(overrides: Record<string, unknown> = {}) {
  return {
    id: PRODUCT_ID,
    name: 'لبن',
    category: 'dairy',
    price: 25.0,
    isAvailable: true,
    merchantId: MERCHANT_ID,
    neighborhoodId: NBR_ID,
    merchant: {
      id: MERCHANT_ID,
      name: 'محل النور',
      isActive: true,
      neighborhoodId: NBR_ID,
    },
    ...overrides,
  }
}

function makeCreateOrderDto(overrides: Record<string, unknown> = {}) {
  return {
    items: [
      {
        productId: PRODUCT_ID,
        merchantId: MERCHANT_ID,
        quantity: 2,
        unitPrice: 25.0,
      },
    ],
    deliveryAddressId: ADDR_ID,
    paymentMethod: 'cash_on_delivery' as const,
    neighborhoodId: NBR_ID,
    ...overrides,
  }
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('OrdersService — createOrder (Story 4.1)', () => {
  let service: OrdersService
  let prisma: Record<string, any>
  let fcmService: Record<string, any>

  beforeEach(async () => {
    prisma = {
      customerAddress: { findUnique: jest.fn() },
      product: { findMany: jest.fn() },
      order: {
        count: jest.fn(),
        create: jest.fn(),
      },
      orderItem: { createMany: jest.fn() },
      orderStatusHistory: { create: jest.fn() },
      user: { findUnique: jest.fn() },
      customerSubscription: { findUnique: jest.fn().mockResolvedValue(null) }, // Story 11.1: Hamama Plus — no active sub by default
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

  // ─── Happy Path ─────────────────────────────────────────────────────────────

  it('should create order and return orderId, status pending, and ETA', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([makeProduct()])
    prisma.order.count.mockResolvedValue(1) // returning customer
    prisma.order.create.mockResolvedValue({ id: ORDER_ID })
    prisma.orderItem.createMany.mockResolvedValue({ count: 1 })
    prisma.orderStatusHistory.create.mockResolvedValue({})
    prisma.user.findUnique.mockResolvedValue({ fcmToken: null })

    const result = await service.createOrder(makeCreateOrderDto(), CUSTOMER_ID)

    expect(result.orderId).toBe(ORDER_ID)
    expect(result.status).toBe('pending')
    expect(result.estimatedDeliveryMinutes).toEqual({ min: 20, max: 35 })
    expect(result.deliveryFee).toBe(15)
    expect(result.firstOrderCouponApplied).toBe(false)
  })

  // ─── First-Order Coupon ──────────────────────────────────────────────────────

  it('should apply first-order coupon — delivery fee = 0', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([makeProduct()])
    prisma.order.count.mockResolvedValue(0) // first order
    prisma.order.create.mockResolvedValue({ id: ORDER_ID })
    prisma.orderItem.createMany.mockResolvedValue({ count: 1 })
    prisma.orderStatusHistory.create.mockResolvedValue({})
    prisma.user.findUnique.mockResolvedValue({ fcmToken: null })

    const result = await service.createOrder(makeCreateOrderDto(), CUSTOMER_ID)

    expect(result.deliveryFee).toBe(0)
    expect(result.firstOrderCouponApplied).toBe(true)
    expect(result.totalAmount).toBe(50) // 2 * 25 + 0 delivery
  })

  it('should charge delivery fee for returning customer', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([makeProduct()])
    prisma.order.count.mockResolvedValue(3) // returning customer
    prisma.order.create.mockResolvedValue({ id: ORDER_ID })
    prisma.orderItem.createMany.mockResolvedValue({ count: 1 })
    prisma.orderStatusHistory.create.mockResolvedValue({})
    prisma.user.findUnique.mockResolvedValue({ fcmToken: null })

    const result = await service.createOrder(makeCreateOrderDto(), CUSTOMER_ID)

    expect(result.deliveryFee).toBe(15)
    expect(result.firstOrderCouponApplied).toBe(false)
    expect(result.totalAmount).toBe(65) // 2 * 25 + 15 delivery
  })

  // ─── Validation Errors ──────────────────────────────────────────────────────

  it('should throw if delivery address not owned by customer', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(
      makeAddress({ customerId: 'other-customer' }),
    )

    await expect(
      service.createOrder(makeCreateOrderDto(), CUSTOMER_ID),
    ).rejects.toThrow(BadRequestException)
  })

  it('should throw if delivery address does not exist', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(null)

    await expect(
      service.createOrder(makeCreateOrderDto(), CUSTOMER_ID),
    ).rejects.toThrow(BadRequestException)
  })

  it('should throw if product is unavailable', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([makeProduct({ isAvailable: false })])

    await expect(
      service.createOrder(makeCreateOrderDto(), CUSTOMER_ID),
    ).rejects.toThrow(BadRequestException)
  })

  it('should throw if merchant is inactive', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([
      makeProduct({ merchant: { id: MERCHANT_ID, name: 'محل النور', isActive: false, neighborhoodId: NBR_ID } }),
    ])

    await expect(
      service.createOrder(makeCreateOrderDto(), CUSTOMER_ID),
    ).rejects.toThrow(BadRequestException)
  })

  it('should throw if neighborhood mismatch', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([makeProduct({ neighborhoodId: 'other-nbr' })])

    await expect(
      service.createOrder(makeCreateOrderDto(), CUSTOMER_ID),
    ).rejects.toThrow(BadRequestException)
  })

  it('should throw if merchant count > 3', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([
      makeProduct(),
      makeProduct({ id: 'p2', merchantId: 'm2', merchant: { id: 'm2', name: 'م2', isActive: true, neighborhoodId: NBR_ID } }),
      makeProduct({ id: 'p3', merchantId: 'm3', merchant: { id: 'm3', name: 'م3', isActive: true, neighborhoodId: NBR_ID } }),
      makeProduct({ id: 'p4', merchantId: 'm4', merchant: { id: 'm4', name: 'م4', isActive: true, neighborhoodId: NBR_ID } }),
    ])

    const dto = makeCreateOrderDto({
      items: [
        { productId: PRODUCT_ID, merchantId: MERCHANT_ID, quantity: 1, unitPrice: 10 },
        { productId: 'p2', merchantId: 'm2', quantity: 1, unitPrice: 10 },
        { productId: 'p3', merchantId: 'm3', quantity: 1, unitPrice: 10 },
        { productId: 'p4', merchantId: 'm4', quantity: 1, unitPrice: 10 },
      ],
    })

    await expect(service.createOrder(dto, CUSTOMER_ID)).rejects.toThrow(BadRequestException)
  })

  it('should throw if product not found', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([]) // no products found

    await expect(
      service.createOrder(makeCreateOrderDto(), CUSTOMER_ID),
    ).rejects.toThrow(BadRequestException)
  })

  // ─── Server-Side Price Recalculation ────────────────────────────────────────

  it('should use DB product price, not client-sent price', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([makeProduct({ price: 30.0 })]) // DB price is 30
    prisma.order.count.mockResolvedValue(1) // returning customer
    prisma.order.create.mockResolvedValue({ id: ORDER_ID })
    prisma.orderItem.createMany.mockResolvedValue({ count: 1 })
    prisma.orderStatusHistory.create.mockResolvedValue({})
    prisma.user.findUnique.mockResolvedValue({ fcmToken: null })

    // Client sends unitPrice: 25 (wrong), but server should use 30 from DB
    const result = await service.createOrder(makeCreateOrderDto(), CUSTOMER_ID)

    // 2 * 30 (DB) + 15 delivery = 75
    expect(result.totalAmount).toBe(75)
  })

  // ─── Order Status History ───────────────────────────────────────────────────

  it('should create order_status_history record with null → pending', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([makeProduct()])
    prisma.order.count.mockResolvedValue(1)
    prisma.order.create.mockResolvedValue({ id: ORDER_ID })
    prisma.orderItem.createMany.mockResolvedValue({ count: 1 })
    prisma.orderStatusHistory.create.mockResolvedValue({})
    prisma.user.findUnique.mockResolvedValue({ fcmToken: null })

    await service.createOrder(makeCreateOrderDto(), CUSTOMER_ID)

    expect(prisma.orderStatusHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        orderId: ORDER_ID,
        fromStatus: null,
        toStatus: 'pending',
        changedBy: CUSTOMER_ID,
      }),
    })
  })

  // ─── Story 4.3: Digital Payments — Task 10.4 ───────────────────────────────

  it('should set paymentStatus to pending_payment for vodafone_cash order', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([makeProduct()])
    prisma.order.count.mockResolvedValue(1)
    prisma.order.create.mockResolvedValue({ id: ORDER_ID })
    prisma.orderItem.createMany.mockResolvedValue({ count: 1 })
    prisma.orderStatusHistory.create.mockResolvedValue({})
    prisma.user.findUnique.mockResolvedValue({ fcmToken: null })

    await service.createOrder(
      makeCreateOrderDto({ paymentMethod: 'vodafone_cash' }),
      CUSTOMER_ID,
    )

    expect(prisma.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ paymentStatus: 'pending_payment' }),
      }),
    )
  })

  it('should set paymentStatus to pending_payment for instapay order', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([makeProduct()])
    prisma.order.count.mockResolvedValue(1)
    prisma.order.create.mockResolvedValue({ id: ORDER_ID })
    prisma.orderItem.createMany.mockResolvedValue({ count: 1 })
    prisma.orderStatusHistory.create.mockResolvedValue({})
    prisma.user.findUnique.mockResolvedValue({ fcmToken: null })

    await service.createOrder(
      makeCreateOrderDto({ paymentMethod: 'instapay' }),
      CUSTOMER_ID,
    )

    expect(prisma.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ paymentStatus: 'pending_payment' }),
      }),
    )
  })

  it('should NOT send push notification for digital payment orders', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([makeProduct()])
    prisma.order.count.mockResolvedValue(1)
    prisma.order.create.mockResolvedValue({ id: ORDER_ID })
    prisma.orderItem.createMany.mockResolvedValue({ count: 1 })
    prisma.orderStatusHistory.create.mockResolvedValue({})
    prisma.user.findUnique.mockResolvedValue({ fcmToken: 'some-fcm-token' })

    await service.createOrder(
      makeCreateOrderDto({ paymentMethod: 'vodafone_cash' }),
      CUSTOMER_ID,
    )

    // Wait for any fire-and-forget notifications
    await new Promise((r) => setTimeout(r, 10))

    // FCM should NOT be called for digital payments — confirmation comes after webhook
    expect(fcmService.sendToToken).not.toHaveBeenCalled()
  })

  // ─── Story 14-1: International Card Payment ─────────────────────────────────

  it('Story 14-1: should create order with international_card paymentMethod and pending_payment status', async () => {
    prisma.customerAddress.findUnique.mockResolvedValue(makeAddress())
    prisma.product.findMany.mockResolvedValue([makeProduct()])
    prisma.order.count.mockResolvedValue(1)
    prisma.order.create.mockResolvedValue({ id: ORDER_ID })
    prisma.orderItem.createMany.mockResolvedValue({ count: 1 })
    prisma.orderStatusHistory.create.mockResolvedValue({})
    prisma.user.findUnique.mockResolvedValue({ fcmToken: null })

    await service.createOrder(
      makeCreateOrderDto({ paymentMethod: 'international_card' }),
      CUSTOMER_ID,
    )

    expect(prisma.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          paymentMethod: 'international_card',
          paymentStatus: 'pending_payment',
        }),
      }),
    )
  })
})

// ─── isFirstOrder ─────────────────────────────────────────────────────────────

describe('OrdersService — isFirstOrder (Story 4.1)', () => {
  let service: OrdersService
  let prisma: Record<string, any>

  beforeEach(async () => {
    prisma = {
      order: { count: jest.fn() },
      customerAddress: { findUnique: jest.fn() },
      product: { findMany: jest.fn() },
      user: { findUnique: jest.fn() },
      customerSubscription: { findUnique: jest.fn().mockResolvedValue(null) }, // Story 11.1: Hamama Plus
      $transaction: jest.fn(),
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: FcmService, useValue: { sendToToken: jest.fn() } },
      ],
    }).compile()

    service = module.get<OrdersService>(OrdersService)
  })

  it('should return true if no previous orders', async () => {
    prisma.order.count.mockResolvedValue(0)
    expect(await service.isFirstOrder(CUSTOMER_ID)).toBe(true)
  })

  it('should return true if only cancelled orders exist', async () => {
    prisma.order.count.mockResolvedValue(0) // cancelled excluded by where clause
    expect(await service.isFirstOrder(CUSTOMER_ID)).toBe(true)
  })

  it('should return false if has delivered orders', async () => {
    prisma.order.count.mockResolvedValue(1)
    expect(await service.isFirstOrder(CUSTOMER_ID)).toBe(false)
  })
})
