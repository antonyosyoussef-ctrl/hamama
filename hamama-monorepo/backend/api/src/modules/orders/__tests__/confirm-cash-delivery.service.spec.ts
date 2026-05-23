/**
 * Orders Service Tests — Story 4.2: Cash on Delivery Payment
 *
 * Tests: confirmCashDelivery, getOrderDetail with COD info,
 * COD order creation paymentStatus.
 */
import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException, NotFoundException } from '@nestjs/common'
import { OrdersService } from '../orders.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'

// ─── Mock helpers ─────────────────────────────────────────────────────────────

const CUSTOMER_ID = 'cust-uuid-1'
const DRIVER_ID = 'driver-uuid-1'
const ORDER_ID = 'order-uuid-1'
const NBR_ID = 'nbr-uuid-1'
const MERCHANT_ID = 'merchant-uuid-1'

function makeCodOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: ORDER_ID,
    status: 'picked_up',
    customerId: CUSTOMER_ID,
    driverId: DRIVER_ID,
    neighborhoodId: NBR_ID,
    paymentMethod: 'cash_on_delivery',
    paymentStatus: 'pending_cash',
    totalAmount: 65.0,
    deliveryFee: 15.0,
    createdAt: new Date('2026-04-14T10:00:00Z'),
    updatedAt: new Date('2026-04-14T10:00:00Z'),
    cashCollectedAmount: null,
    cashCollectedAt: null,
    cashCollectedByDriverId: null,
    ...overrides,
  }
}

function makeOrderWithItems(overrides: Record<string, unknown> = {}) {
  return {
    ...makeCodOrder(overrides),
    items: [
      {
        productId: 'prod-1',
        productName: 'لبن',
        merchantId: MERCHANT_ID,
        quantity: 2,
        unitPrice: 25.0,
        merchant: { id: MERCHANT_ID, name: 'محل النور' },
      },
    ],
  }
}

// ─── confirmCashDelivery Tests ────────────────────────────────────────────────

describe('OrdersService — confirmCashDelivery (Story 4.2)', () => {
  let service: OrdersService
  let prisma: Record<string, any>
  let fcmService: Record<string, any>

  beforeEach(async () => {
    prisma = {
      order: {
        findUnique: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      orderStatusHistory: { create: jest.fn() },
      user: { findUnique: jest.fn().mockResolvedValue({ fcmToken: null }) },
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

  it('should deliver COD order → status delivered, payment_status cash_collected', async () => {
    prisma.order.findUnique.mockResolvedValue(makeCodOrder())

    const result = await service.confirmCashDelivery(ORDER_ID, DRIVER_ID, {
      cashCollectedAmount: 65.0,
    })

    expect(result.status).toBe('delivered')
    expect(result.paymentStatus).toBe('cash_collected')
    expect(result.cashCollectedAmount).toBe(65.0)
    expect(result.cashDiscrepancy).toBe(false)
  })

  it('should record exact amount match → cashDiscrepancy: false', async () => {
    prisma.order.findUnique.mockResolvedValue(makeCodOrder({ totalAmount: 100.0 }))

    const result = await service.confirmCashDelivery(ORDER_ID, DRIVER_ID, {
      cashCollectedAmount: 100.0,
    })

    expect(result.cashDiscrepancy).toBe(false)
  })

  it('should flag discrepancy when collected amount differs', async () => {
    prisma.order.findUnique.mockResolvedValue(makeCodOrder({ totalAmount: 65.0 }))

    const result = await service.confirmCashDelivery(ORDER_ID, DRIVER_ID, {
      cashCollectedAmount: 70.0,
    })

    expect(result.cashDiscrepancy).toBe(true)
    expect(result.cashCollectedAmount).toBe(70.0)
    expect(result.status).toBe('delivered') // still delivers
  })

  it('should throw BadRequestException for non-COD order', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeCodOrder({ paymentMethod: 'vodafone_cash' }),
    )

    await expect(
      service.confirmCashDelivery(ORDER_ID, DRIVER_ID, { cashCollectedAmount: 65.0 }),
    ).rejects.toThrow(BadRequestException)
  })

  it('should throw BadRequestException for already delivered order', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeCodOrder({ status: 'delivered' }),
    )

    await expect(
      service.confirmCashDelivery(ORDER_ID, DRIVER_ID, { cashCollectedAmount: 65.0 }),
    ).rejects.toThrow(BadRequestException)
  })

  it('should throw BadRequestException for cancelled order', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeCodOrder({ status: 'cancelled' }),
    )

    await expect(
      service.confirmCashDelivery(ORDER_ID, DRIVER_ID, { cashCollectedAmount: 65.0 }),
    ).rejects.toThrow(BadRequestException)
  })

  it('should throw NotFoundException if order does not exist', async () => {
    prisma.order.findUnique.mockResolvedValue(null)

    await expect(
      service.confirmCashDelivery(ORDER_ID, DRIVER_ID, { cashCollectedAmount: 65.0 }),
    ).rejects.toThrow(NotFoundException)
  })

  it('should create status history record', async () => {
    prisma.order.findUnique.mockResolvedValue(makeCodOrder({ status: 'picked_up' }))

    await service.confirmCashDelivery(ORDER_ID, DRIVER_ID, {
      cashCollectedAmount: 65.0,
    })

    expect(prisma.orderStatusHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        orderId: ORDER_ID,
        fromStatus: 'picked_up',
        toStatus: 'delivered',
        changedBy: DRIVER_ID,
      }),
    })
  })

  it('should update order with cash collection data in transaction', async () => {
    prisma.order.findUnique.mockResolvedValue(makeCodOrder())

    await service.confirmCashDelivery(ORDER_ID, DRIVER_ID, {
      cashCollectedAmount: 65.0,
    })

    expect(prisma.order.update).toHaveBeenCalledWith({
      where: { id: ORDER_ID },
      data: expect.objectContaining({
        status: 'delivered',
        paymentStatus: 'cash_collected',
        cashCollectedAmount: 65.0,
        cashCollectedByDriverId: DRIVER_ID,
      }),
    })
  })

  it('should throw BadRequestException if driver is not assigned to order', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeCodOrder({ driverId: 'other-driver-uuid' }),
    )

    await expect(
      service.confirmCashDelivery(ORDER_ID, DRIVER_ID, { cashCollectedAmount: 65.0 }),
    ).rejects.toThrow(BadRequestException)
  })
})

// ─── getOrderDetail Tests ─────────────────────────────────────────────────────

describe('OrdersService — getOrderDetail (Story 4.2)', () => {
  let service: OrdersService
  let prisma: Record<string, any>
  let fcmService: Record<string, any>

  beforeEach(async () => {
    prisma = {
      order: {
        findUnique: jest.fn(),
        count: jest.fn(),
      },
      user: { findUnique: jest.fn() },
      $transaction: jest.fn(),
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

  it('should return COD order with cashCollection required: true', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrderWithItems())

    const result = await service.getOrderDetail(ORDER_ID, CUSTOMER_ID)

    expect(result.cashCollection.required).toBe(true)
    expect(result.cashCollection.amountDue).toBe(65.0)
    expect(result.paymentMethod).toBe('cash_on_delivery')
  })

  it('should return non-COD order with cashCollection required: false', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeOrderWithItems({ paymentMethod: 'vodafone_cash' }),
    )

    const result = await service.getOrderDetail(ORDER_ID, CUSTOMER_ID)

    expect(result.cashCollection.required).toBe(false)
    expect(result.cashCollection.amountDue).toBe(0)
  })

  it('should throw NotFoundException if order does not exist', async () => {
    prisma.order.findUnique.mockResolvedValue(null)

    await expect(
      service.getOrderDetail(ORDER_ID, CUSTOMER_ID),
    ).rejects.toThrow(NotFoundException)
  })

  it('should throw NotFoundException if user is not owner', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeOrderWithItems({ customerId: 'other-user', driverId: 'other-driver' }),
    )

    await expect(
      service.getOrderDetail(ORDER_ID, CUSTOMER_ID),
    ).rejects.toThrow(NotFoundException)
  })

  it('should allow assigned driver to view order detail', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrderWithItems())

    const result = await service.getOrderDetail(ORDER_ID, DRIVER_ID)

    expect(result.id).toBe(ORDER_ID)
  })

  it('should return items with merchant names', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrderWithItems())

    const result = await service.getOrderDetail(ORDER_ID, CUSTOMER_ID)

    expect(result.items).toHaveLength(1)
    expect(result.items[0].merchantName).toBe('محل النور')
    expect(result.items[0].productName).toBe('لبن')
  })
})

// ─── COD Order Creation paymentStatus ─────────────────────────────────────────

describe('OrdersService — createOrder COD paymentStatus (Story 4.2)', () => {
  let service: OrdersService
  let prisma: Record<string, any>
  let fcmService: Record<string, any>

  const ADDR_ID = 'addr-uuid-1'

  beforeEach(async () => {
    prisma = {
      customerAddress: {
        findUnique: jest.fn().mockResolvedValue({
          id: ADDR_ID,
          customerId: CUSTOMER_ID,
          neighborhoodId: NBR_ID,
        }),
      },
      product: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'prod-1',
            name: 'لبن',
            price: 25.0,
            isAvailable: true,
            merchantId: MERCHANT_ID,
            neighborhoodId: NBR_ID,
            merchant: { id: MERCHANT_ID, name: 'محل النور', isActive: true, neighborhoodId: NBR_ID },
          },
        ]),
      },
      order: {
        count: jest.fn().mockResolvedValue(1),
        create: jest.fn().mockResolvedValue({ id: ORDER_ID }),
      },
      orderItem: { createMany: jest.fn().mockResolvedValue({ count: 1 }) },
      orderStatusHistory: { create: jest.fn().mockResolvedValue({}) },
      user: { findUnique: jest.fn().mockResolvedValue({ fcmToken: null }) },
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

  it('should set paymentStatus pending_cash for COD orders', async () => {
    await service.createOrder(
      {
        items: [{ productId: 'prod-1', merchantId: MERCHANT_ID, quantity: 2, unitPrice: 25.0 }],
        deliveryAddressId: ADDR_ID,
        paymentMethod: 'cash_on_delivery',
        neighborhoodId: NBR_ID,
      },
      CUSTOMER_ID,
    )

    expect(prisma.order.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        paymentStatus: 'pending_cash',
      }),
    })
  })

  it('should set paymentStatus pending_payment for digital payment orders (Story 4.3 update)', async () => {
    await service.createOrder(
      {
        items: [{ productId: 'prod-1', merchantId: MERCHANT_ID, quantity: 2, unitPrice: 25.0 }],
        deliveryAddressId: ADDR_ID,
        paymentMethod: 'vodafone_cash',
        neighborhoodId: NBR_ID,
      },
      CUSTOMER_ID,
    )

    expect(prisma.order.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        paymentStatus: 'pending_payment',
      }),
    })
  })

  it('should return cashAmountDue for COD orders', async () => {
    const result = await service.createOrder(
      {
        items: [{ productId: 'prod-1', merchantId: MERCHANT_ID, quantity: 2, unitPrice: 25.0 }],
        deliveryAddressId: ADDR_ID,
        paymentMethod: 'cash_on_delivery',
        neighborhoodId: NBR_ID,
      },
      CUSTOMER_ID,
    )

    expect(result.cashAmountDue).toBe(65) // 2*25 + 15 delivery
  })

  it('should return cashAmountDue null for non-COD orders', async () => {
    const result = await service.createOrder(
      {
        items: [{ productId: 'prod-1', merchantId: MERCHANT_ID, quantity: 2, unitPrice: 25.0 }],
        deliveryAddressId: ADDR_ID,
        paymentMethod: 'instapay',
        neighborhoodId: NBR_ID,
      },
      CUSTOMER_ID,
    )

    expect(result.cashAmountDue).toBeNull()
  })
})
