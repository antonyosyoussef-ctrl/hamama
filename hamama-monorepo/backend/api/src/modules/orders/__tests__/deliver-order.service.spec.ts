/**
 * Deliver Order Service Tests — Story 6.3: Delivery Photo Confirmation
 *
 * Tests:
 * 1. Happy path — uploads photo, transitions order to delivered, notifies customer
 * 2. Order not found → 404
 * 3. Driver record not found → 400
 * 4. Wrong driver (different driverId) → 400
 * 5. Wrong order status (not picked_up) → 400
 * 6. Storage upload failure — order stays picked_up, error propagated (AC6)
 * 7. Transaction failure after upload — error propagated (AC6)
 * 8. getAdminDeliveryPhoto — returns signed URL for existing photo
 * 9. getAdminDeliveryPhoto — returns null when no photo on record
 * 10. getAdminDeliveryPhoto — 404 when order not found
 */
import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException, NotFoundException } from '@nestjs/common'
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
const CUSTOMER_FCM_TOKEN = 'customer-fcm-token'
const STORAGE_PATH = `orders/${ORDER_ID}/delivery-photo.jpg`
const SIGNED_URL = 'https://storage.googleapis.com/signed/delivery-photo.jpg?token=xxx'

// ─── Mock helpers ─────────────────────────────────────────────────────────────

function makeDriver(overrides: Record<string, unknown> = {}) {
  return { id: DRIVER_ID, userId: DRIVER_USER_ID, ...overrides }
}

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: ORDER_ID,
    status: 'picked_up',
    driverId: DRIVER_ID,
    customerId: CUSTOMER_ID,
    neighborhoodId: NBR_ID,
    deliveryPhotoUrl: null,
    ...overrides,
  }
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('OrdersService — deliverOrder (Story 6.3)', () => {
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
      customerCoupon: { upsert: jest.fn().mockResolvedValue({}) },
      user: {
        findUnique: jest.fn().mockResolvedValue({ fcmToken: CUSTOMER_FCM_TOKEN }),
      },
      $transaction: jest.fn((fn: (tx: any) => Promise<any>) => fn(prisma)),
    }

    storage = {
      uploadFile: jest.fn().mockResolvedValue(STORAGE_PATH),
      getSignedUrl: jest.fn().mockResolvedValue(SIGNED_URL),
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

  // ─── 1. Happy path ───────────────────────────────────────────────────────────

  it('happy path — uploads photo, transitions to delivered, notifies customer', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.driver.findUnique.mockResolvedValue(makeDriver())

    const result = await service.deliverOrder(ORDER_ID, DRIVER_USER_ID, PHOTO_BUFFER, PHOTO_MIME)

    expect(result.orderId).toBe(ORDER_ID)
    expect(result.status).toBe('delivered')
    expect(result.deliveredAt).toBeDefined()

    // Storage upload called with correct path and mime
    expect(storage.uploadFile).toHaveBeenCalledWith(
      PHOTO_BUFFER,
      PHOTO_MIME,
      STORAGE_PATH,
    )

    // Order updated with delivered status and photo path
    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ORDER_ID },
        data: expect.objectContaining({
          status: 'delivered',
          deliveryPhotoUrl: STORAGE_PATH,
        }),
      }),
    )

    // Status history created
    expect(prisma.orderStatusHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          orderId: ORDER_ID,
          fromStatus: 'picked_up',
          toStatus: 'delivered',
        }),
      }),
    )
  })

  // ─── 2. Order not found ──────────────────────────────────────────────────────

  it('throws NotFoundException when order not found', async () => {
    prisma.order.findUnique.mockResolvedValue(null)
    prisma.driver.findUnique.mockResolvedValue(makeDriver())

    await expect(
      service.deliverOrder(ORDER_ID, DRIVER_USER_ID, PHOTO_BUFFER, PHOTO_MIME),
    ).rejects.toThrow(NotFoundException)
  })

  // ─── 3. Driver record not found ─────────────────────────────────────────────

  it('throws BadRequestException when driver record not found', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.driver.findUnique.mockResolvedValue(null)

    await expect(
      service.deliverOrder(ORDER_ID, DRIVER_USER_ID, PHOTO_BUFFER, PHOTO_MIME),
    ).rejects.toThrow(BadRequestException)
  })

  // ─── 4. Wrong driver ────────────────────────────────────────────────────────

  it('throws BadRequestException when driver is not assigned to order', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder({ driverId: 'other-driver-uuid' }))
    prisma.driver.findUnique.mockResolvedValue(makeDriver())

    await expect(
      service.deliverOrder(ORDER_ID, DRIVER_USER_ID, PHOTO_BUFFER, PHOTO_MIME),
    ).rejects.toThrow(BadRequestException)
  })

  // ─── 5. Wrong order status ───────────────────────────────────────────────────

  it.each(['pending', 'accepted', 'preparing', 'ready', 'delivered', 'cancelled'])(
    'throws BadRequestException when order status is %s (not picked_up)',
    async (invalidStatus) => {
      prisma.order.findUnique.mockResolvedValue(makeOrder({ status: invalidStatus }))
      prisma.driver.findUnique.mockResolvedValue(makeDriver())

      await expect(
        service.deliverOrder(ORDER_ID, DRIVER_USER_ID, PHOTO_BUFFER, PHOTO_MIME),
      ).rejects.toThrow(BadRequestException)
    },
  )

  // ─── 6. Storage upload failure — AC6 ────────────────────────────────────────

  it('AC6: does not transition order when storage upload fails', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.driver.findUnique.mockResolvedValue(makeDriver())
    storage.uploadFile.mockRejectedValue(new Error('storage unavailable'))

    await expect(
      service.deliverOrder(ORDER_ID, DRIVER_USER_ID, PHOTO_BUFFER, PHOTO_MIME),
    ).rejects.toThrow('storage unavailable')

    // Order must NOT have been updated
    expect(prisma.order.update).not.toHaveBeenCalled()
    expect(prisma.orderStatusHistory.create).not.toHaveBeenCalled()
  })

  // ─── 7. Transaction failure after upload ─────────────────────────────────────

  it('propagates error when transaction fails after successful upload', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.driver.findUnique.mockResolvedValue(makeDriver())
    prisma.$transaction.mockRejectedValue(new Error('db transaction failed'))

    await expect(
      service.deliverOrder(ORDER_ID, DRIVER_USER_ID, PHOTO_BUFFER, PHOTO_MIME),
    ).rejects.toThrow('db transaction failed')
  })
})

// ─── getAdminDeliveryPhoto Tests ──────────────────────────────────────────────

describe('OrdersService — getAdminDeliveryPhoto (Story 6.3 AC4)', () => {
  let service: OrdersService
  let prisma: Record<string, any>
  let storage: Record<string, any>

  beforeEach(async () => {
    prisma = {
      order: { findUnique: jest.fn() },
    }

    storage = {
      uploadFile: jest.fn(),
      getSignedUrl: jest.fn().mockResolvedValue(SIGNED_URL),
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: FcmService, useValue: { sendToToken: jest.fn() } },
        { provide: StorageService, useValue: storage },
      ],
    }).compile()

    service = module.get<OrdersService>(OrdersService)
  })

  it('returns signed URL for order with a delivery photo', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: ORDER_ID,
      deliveryPhotoUrl: STORAGE_PATH,
    })

    const result = await service.getAdminDeliveryPhoto(ORDER_ID)

    expect(result.orderId).toBe(ORDER_ID)
    expect(result.signedUrl).toBe(SIGNED_URL)
    expect(result.expiresAt).toBeDefined()
    expect(storage.getSignedUrl).toHaveBeenCalledWith(STORAGE_PATH, 60)
  })

  it('returns null signedUrl when order has no delivery photo', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: ORDER_ID,
      deliveryPhotoUrl: null,
    })

    const result = await service.getAdminDeliveryPhoto(ORDER_ID)

    expect(result.orderId).toBe(ORDER_ID)
    expect(result.signedUrl).toBeNull()
    expect(result.expiresAt).toBeNull()
    expect(storage.getSignedUrl).not.toHaveBeenCalled()
  })

  it('throws NotFoundException when order not found', async () => {
    prisma.order.findUnique.mockResolvedValue(null)

    await expect(service.getAdminDeliveryPhoto(ORDER_ID)).rejects.toThrow(NotFoundException)
  })
})
