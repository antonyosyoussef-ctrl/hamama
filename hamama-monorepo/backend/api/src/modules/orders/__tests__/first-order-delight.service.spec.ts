/**
 * First-Order DelightMoment Tests — Story 7.4
 *
 * Tests:
 * 1.  deliverOrder — first delivery → sets isFirstDelivered=true, creates coupon
 * 2.  deliverOrder — subsequent delivery → does NOT set isFirstDelivered, no coupon
 * 3.  deliverOrder — idempotent coupon: CustomerCoupon.upsert called, not create
 * 4.  confirmCashDelivery — first COD delivery → same first-order delight logic
 * 5.  confirmCashDelivery — subsequent COD delivery → no delight
 * 6.  getOrderDetail — first delivered order, not yet acked → returns firstOrderDelight
 * 7.  getOrderDetail — first delivered order, already acked → omits firstOrderDelight
 * 8.  getOrderDetail — non-first delivered order → omits firstOrderDelight
 * 9.  getOrderDetail — order not delivered → omits firstOrderDelight
 * 10. ackFirstOrderDelight — sets hasSeenFirstOrderDelight=true
 * 11. ackFirstOrderDelight — wrong owner → 404
 */
import { Test, TestingModule } from '@nestjs/testing'
import { NotFoundException } from '@nestjs/common'
import { OrdersService } from '../orders.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'
import { StorageService } from '../../storage/storage.service'
import { OrdersGateway } from '../orders.gateway'

// ─── Constants ────────────────────────────────────────────────────────────────

const DRIVER_USER_ID = 'driver-user-uuid'
const DRIVER_ID = 'driver-uuid'
const ORDER_ID = 'order-uuid'
const CUSTOMER_ID = 'customer-uuid'
const NBR_ID = 'nbr-uuid'

// ─── Mock helpers ─────────────────────────────────────────────────────────────

function makePickedUpOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: ORDER_ID,
    status: 'picked_up',
    driverId: DRIVER_ID,
    customerId: CUSTOMER_ID,
    neighborhoodId: NBR_ID,
    deliveryPhotoUrl: null,
    isFirstDelivered: false,
    ...overrides,
  }
}

function makeDeliveredOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: ORDER_ID,
    status: 'delivered',
    driverId: DRIVER_ID,
    customerId: CUSTOMER_ID,
    neighborhoodId: NBR_ID,
    deliveryPhotoUrl: 'orders/order-uuid/delivery-photo.jpg',
    isFirstDelivered: false,
    paymentMethod: 'digital',
    totalAmount: 100,
    deliveryFee: 15,
    createdAt: new Date('2026-04-01'),
    updatedAt: new Date('2026-04-01'),
    items: [],
    ...overrides,
  }
}

function makeCodOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: ORDER_ID,
    status: 'pending',
    driverId: DRIVER_ID,
    customerId: CUSTOMER_ID,
    neighborhoodId: NBR_ID,
    paymentMethod: 'cash_on_delivery',
    totalAmount: 100,
    isFirstDelivered: false,
    ...overrides,
  }
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('OrdersService — Story 7.4 First-Order Delight', () => {
  let service: OrdersService
  let prisma: Record<string, any>
  let storage: Record<string, any>
  let fcm: Record<string, any>

  const PHOTO_BUFFER = Buffer.from('fake-jpeg-bytes')
  const PHOTO_MIME = 'image/jpeg'

  beforeEach(async () => {
    prisma = {
      driver: { findUnique: jest.fn() },
      order: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
        count: jest.fn().mockResolvedValue(0),
      },
      orderStatusHistory: { create: jest.fn() },
      orderRating: { create: jest.fn() },
      user: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      customerCoupon: {
        upsert: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn(),
      },
      $transaction: jest.fn((fn: (tx: any) => Promise<any>) => fn(prisma)),
    }

    storage = {
      uploadFile: jest.fn().mockResolvedValue('orders/order-uuid/delivery-photo.jpg'),
      getSignedUrl: jest.fn(),
    }
    fcm = { sendToToken: jest.fn().mockResolvedValue(true) }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: FcmService, useValue: fcm },
        { provide: StorageService, useValue: storage },
        { provide: OrdersGateway, useValue: { emitStatusChanged: jest.fn() } },
      ],
    }).compile()

    service = module.get<OrdersService>(OrdersService)
  })

  // ─── 1. deliverOrder: first delivery sets flag and creates coupon ─────────────

  it('1 — deliverOrder: first delivery sets isFirstDelivered=true and upserts coupon', async () => {
    prisma.order.findUnique.mockResolvedValue(makePickedUpOrder())
    prisma.driver.findUnique.mockResolvedValue({ id: DRIVER_ID, userId: DRIVER_USER_ID })
    prisma.user.findUnique.mockResolvedValue({ fcmToken: null })
    // count returns 0 → first delivery
    prisma.order.count.mockResolvedValue(0)

    await service.deliverOrder(ORDER_ID, DRIVER_USER_ID, PHOTO_BUFFER, PHOTO_MIME)

    // isFirstDelivered should be set to true in the order update
    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ isFirstDelivered: true }),
      }),
    )

    // CustomerCoupon.upsert called once with the customer's id
    expect(prisma.customerCoupon.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { customerId: CUSTOMER_ID },
        create: expect.objectContaining({ customerId: CUSTOMER_ID, type: 'second_order_delight' }),
      }),
    )
  })

  // ─── 2. deliverOrder: subsequent delivery does not set flag or coupon ─────────

  it('2 — deliverOrder: subsequent delivery skips isFirstDelivered and coupon', async () => {
    prisma.order.findUnique.mockResolvedValue(makePickedUpOrder())
    prisma.driver.findUnique.mockResolvedValue({ id: DRIVER_ID, userId: DRIVER_USER_ID })
    prisma.user.findUnique.mockResolvedValue({ fcmToken: null })
    // count returns 1 → not first delivery
    prisma.order.count.mockResolvedValue(1)

    await service.deliverOrder(ORDER_ID, DRIVER_USER_ID, PHOTO_BUFFER, PHOTO_MIME)

    const updateCall = prisma.order.update.mock.calls[0][0]
    expect(updateCall.data.isFirstDelivered).toBeUndefined()
    expect(prisma.customerCoupon.upsert).not.toHaveBeenCalled()
  })

  // ─── 3. deliverOrder: upsert is idempotent (no duplicate insert) ──────────────

  it('3 — deliverOrder: coupon upsert uses update:{} for idempotency', async () => {
    prisma.order.findUnique.mockResolvedValue(makePickedUpOrder())
    prisma.driver.findUnique.mockResolvedValue({ id: DRIVER_ID, userId: DRIVER_USER_ID })
    prisma.user.findUnique.mockResolvedValue({ fcmToken: null })
    prisma.order.count.mockResolvedValue(0)

    await service.deliverOrder(ORDER_ID, DRIVER_USER_ID, PHOTO_BUFFER, PHOTO_MIME)

    const upsertCall = prisma.customerCoupon.upsert.mock.calls[0][0]
    // update block must be empty so existing records are never overwritten
    expect(upsertCall.update).toEqual({})
  })

  // ─── 4. confirmCashDelivery: first COD delivery sets flag and coupon ──────────

  it('4 — confirmCashDelivery: first COD delivery sets isFirstDelivered=true and coupon', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeCodOrder({ status: 'picked_up', paymentMethod: 'cash_on_delivery' }),
    )
    prisma.user.findUnique.mockResolvedValue({ fcmToken: null })
    prisma.order.count.mockResolvedValue(0)

    await service.confirmCashDelivery(ORDER_ID, DRIVER_ID, { cashCollectedAmount: 100 })

    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ isFirstDelivered: true }),
      }),
    )
    expect(prisma.customerCoupon.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { customerId: CUSTOMER_ID } }),
    )
  })

  // ─── 5. confirmCashDelivery: subsequent COD delivery skips delight ────────────

  it('5 — confirmCashDelivery: subsequent COD delivery skips delight', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeCodOrder({ status: 'picked_up', paymentMethod: 'cash_on_delivery' }),
    )
    prisma.user.findUnique.mockResolvedValue({ fcmToken: null })
    prisma.order.count.mockResolvedValue(2)

    await service.confirmCashDelivery(ORDER_ID, DRIVER_ID, { cashCollectedAmount: 100 })

    const updateCall = prisma.order.update.mock.calls[0][0]
    expect(updateCall.data.isFirstDelivered).toBeUndefined()
    expect(prisma.customerCoupon.upsert).not.toHaveBeenCalled()
  })

  // ─── 6. getOrderDetail: first delivered + not acked → returns firstOrderDelight

  it('6 — getOrderDetail: first delivered + not acked → includes firstOrderDelight', async () => {
    const expiresAt = new Date('2026-05-01')
    prisma.order.findUnique.mockResolvedValue(
      makeDeliveredOrder({ isFirstDelivered: true, items: [] }),
    )
    prisma.user.findUnique.mockResolvedValue({ hasSeenFirstOrderDelight: false })
    prisma.customerCoupon.findUnique.mockResolvedValue({ discountEGP: 20, expiresAt })

    const result = await service.getOrderDetail(ORDER_ID, CUSTOMER_ID)

    expect(result.firstOrderDelight).toBeDefined()
    expect(result.firstOrderDelight?.eligible).toBe(true)
    expect(result.firstOrderDelight?.coupon.discountEGP).toBe(20)
    expect(result.firstOrderDelight?.coupon.expiresAt).toBe(expiresAt.toISOString())
  })

  // ─── 7. getOrderDetail: first delivered + already acked → omits delight ───────

  it('7 — getOrderDetail: already acked → omits firstOrderDelight', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeDeliveredOrder({ isFirstDelivered: true, items: [] }),
    )
    prisma.user.findUnique.mockResolvedValue({ hasSeenFirstOrderDelight: true })
    prisma.customerCoupon.findUnique.mockResolvedValue({ discountEGP: 20, expiresAt: null })

    const result = await service.getOrderDetail(ORDER_ID, CUSTOMER_ID)

    expect(result.firstOrderDelight).toBeUndefined()
  })

  // ─── 8. getOrderDetail: non-first order → omits delight ──────────────────────

  it('8 — getOrderDetail: non-first order → omits firstOrderDelight', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeDeliveredOrder({ isFirstDelivered: false, items: [] }),
    )

    const result = await service.getOrderDetail(ORDER_ID, CUSTOMER_ID)

    // user/coupon queries should NOT be called for non-first orders
    expect(prisma.user.findUnique).not.toHaveBeenCalled()
    expect(result.firstOrderDelight).toBeUndefined()
  })

  // ─── 9. getOrderDetail: order not delivered → omits delight ──────────────────

  it('9 — getOrderDetail: order not delivered → omits firstOrderDelight', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeDeliveredOrder({ status: 'pending', isFirstDelivered: true, items: [] }),
    )

    const result = await service.getOrderDetail(ORDER_ID, CUSTOMER_ID)

    expect(result.firstOrderDelight).toBeUndefined()
  })

  // ─── 10. ackFirstOrderDelight: sets hasSeenFirstOrderDelight=true ─────────────

  it('10 — ackFirstOrderDelight: marks user as having seen the animation', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: ORDER_ID,
      customerId: CUSTOMER_ID,
      isFirstDelivered: true,
    })

    const result = await service.ackFirstOrderDelight(ORDER_ID, CUSTOMER_ID)

    expect(result.acknowledged).toBe(true)
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: CUSTOMER_ID },
      data: { hasSeenFirstOrderDelight: true },
    })
  })

  // ─── 11. ackFirstOrderDelight: wrong owner → 404 ─────────────────────────────

  it('11 — ackFirstOrderDelight: wrong owner returns 404', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: ORDER_ID,
      customerId: 'other-customer-uuid',
      isFirstDelivered: true,
    })

    await expect(
      service.ackFirstOrderDelight(ORDER_ID, CUSTOMER_ID),
    ).rejects.toBeInstanceOf(NotFoundException)
  })
})
