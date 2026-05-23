/**
 * Confirm Merchant Pickup Service Tests — Story 6.2: Per-Merchant Pickup Confirmation
 *
 * Tests:
 * 1. Happy path single stop (not last) — marks stop picked_up, order stays 'ready'
 * 2. Happy path last stop — transitions order to 'picked_up', emits gateway event, notifies customer
 * 3. 404 order not found
 * 4. 400 wrong driver (different driverId)
 * 5. 400 order not in 'ready' status
 * 6. 404 pickup stop not found for merchant
 * 7. 409 stop already confirmed
 */
import { Test, TestingModule } from '@nestjs/testing'
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common'
import { OrdersService } from '../orders.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'
import { OrdersGateway } from '../orders.gateway'

// ─── Constants ────────────────────────────────────────────────────────────────

const DRIVER_USER_ID = 'driver-user-uuid'
const DRIVER_ID = 'driver-uuid'
const ORDER_ID = 'order-uuid'
const MERCHANT_A_ID = 'merchant-a-uuid'
const MERCHANT_B_ID = 'merchant-b-uuid'
const CUSTOMER_USER_ID = 'customer-user-uuid'
const CUSTOMER_FCM_TOKEN = 'customer-fcm-token'
const NBR_ID = 'nbr-uuid'

// ─── Mock helpers ─────────────────────────────────────────────────────────────

function makeDriver(overrides: Record<string, unknown> = {}) {
  return { id: DRIVER_ID, userId: DRIVER_USER_ID, ...overrides }
}

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: ORDER_ID,
    status: 'ready',
    driverId: DRIVER_ID,
    neighborhoodId: NBR_ID,
    driver: makeDriver(),
    customer: {
      userId: CUSTOMER_USER_ID,
      user: { fcmToken: CUSTOMER_FCM_TOKEN },
    },
    ...overrides,
  }
}

function makeStop(merchantId: string, pickedUpAt: Date | null = null, stopOrder = 1) {
  return { orderId: ORDER_ID, merchantId, stopOrder, pickedUpAt }
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('OrdersService — confirmMerchantPickup (Story 6.2)', () => {
  let service: OrdersService
  let prisma: Record<string, any>
  let gateway: Record<string, any>
  let fcm: Record<string, any>

  beforeEach(async () => {
    prisma = {
      driver: { findUnique: jest.fn() },
      order: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      orderPickupStop: {
        findUnique: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
        createMany: jest.fn(),
      },
      orderStatusHistory: { create: jest.fn() },
      user: { findUnique: jest.fn().mockResolvedValue({ fcmToken: CUSTOMER_FCM_TOKEN }) },
      $transaction: jest.fn((fn: (tx: any) => Promise<any>) => fn(prisma)),
      $queryRaw: jest.fn().mockResolvedValue([]),
    }

    gateway = {
      emitPickupStopUpdated: jest.fn(),
      emitDriverNewAssignment: jest.fn(),
      emitStatusChanged: jest.fn(),
    }

    fcm = { sendToToken: jest.fn() }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: FcmService, useValue: fcm },
        { provide: OrdersGateway, useValue: gateway },
      ],
    }).compile()

    service = module.get<OrdersService>(OrdersService)
  })

  // ─── 1. Happy path — single stop, not last ───────────────────────────────────

  it('returns remainingStops > 0 and does NOT transition order when stops remain', async () => {
    const now = new Date()
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.orderPickupStop.findUnique.mockResolvedValue(makeStop(MERCHANT_A_ID, null, 1))
    prisma.orderPickupStop.update.mockResolvedValue(makeStop(MERCHANT_A_ID, now, 1))
    // 1 stop still pending after this confirmation
    prisma.orderPickupStop.count.mockResolvedValue(1)

    const result = await service.confirmMerchantPickup(ORDER_ID, DRIVER_USER_ID, MERCHANT_A_ID)

    expect(result.orderId).toBe(ORDER_ID)
    expect(result.merchantId).toBe(MERCHANT_A_ID)
    expect(result.remainingStops).toBe(1)
    expect(result.orderStatus).toBe('ready')
    // Order should NOT be updated to picked_up
    expect(prisma.order.update).not.toHaveBeenCalled()
    // Gateway should still emit the per-stop event
    expect(gateway.emitPickupStopUpdated).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: ORDER_ID,
        merchantId: MERCHANT_A_ID,
        remainingStops: 1,
        orderFullyPickedUp: false,
      }),
    )
  })

  // ─── 2. Happy path — last stop ───────────────────────────────────────────────

  it('transitions order to picked_up, notifies customer, emits gateway event when last stop confirmed', async () => {
    const now = new Date()
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.orderPickupStop.findUnique.mockResolvedValue(makeStop(MERCHANT_B_ID, null, 2))
    prisma.orderPickupStop.update.mockResolvedValue(makeStop(MERCHANT_B_ID, now, 2))
    // No stops remaining
    prisma.orderPickupStop.count.mockResolvedValue(0)

    const result = await service.confirmMerchantPickup(ORDER_ID, DRIVER_USER_ID, MERCHANT_B_ID)
    // Flush fire-and-forget async notification
    await new Promise(process.nextTick)

    expect(result.remainingStops).toBe(0)
    expect(result.orderStatus).toBe('picked_up')

    // Order updated to picked_up
    expect(prisma.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'picked_up' }),
      }),
    )

    // Customer notified via FCM
    expect(fcm.sendToToken).toHaveBeenCalledWith(
      CUSTOMER_FCM_TOKEN,
      expect.any(String),
      expect.any(String),
      expect.objectContaining({ type: 'order_status_changed', orderId: ORDER_ID }),
    )

    // Gateway emits fully picked up event
    expect(gateway.emitPickupStopUpdated).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: ORDER_ID,
        merchantId: MERCHANT_B_ID,
        remainingStops: 0,
        orderFullyPickedUp: true,
      }),
    )
  })

  // ─── 3. Order not found ───────────────────────────────────────────────────────

  it('throws NotFoundException when order does not exist', async () => {
    prisma.order.findUnique.mockResolvedValue(null)

    await expect(
      service.confirmMerchantPickup(ORDER_ID, DRIVER_USER_ID, MERCHANT_A_ID),
    ).rejects.toThrow(NotFoundException)
  })

  // ─── 4. Wrong driver ──────────────────────────────────────────────────────────

  it('throws BadRequestException when driver does not own the order', async () => {
    prisma.order.findUnique.mockResolvedValue(
      makeOrder({ driver: makeDriver({ userId: 'different-driver-user-uuid' }) }),
    )

    await expect(
      service.confirmMerchantPickup(ORDER_ID, DRIVER_USER_ID, MERCHANT_A_ID),
    ).rejects.toThrow(BadRequestException)
  })

  // ─── 5. Order not in ready status ─────────────────────────────────────────────

  it('throws BadRequestException when order status is not ready', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder({ status: 'pending' }))

    await expect(
      service.confirmMerchantPickup(ORDER_ID, DRIVER_USER_ID, MERCHANT_A_ID),
    ).rejects.toThrow(BadRequestException)
  })

  // ─── 6. Pickup stop not found ─────────────────────────────────────────────────

  it('throws NotFoundException when pickup stop for merchant does not exist', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.orderPickupStop.findUnique.mockResolvedValue(null)

    await expect(
      service.confirmMerchantPickup(ORDER_ID, DRIVER_USER_ID, MERCHANT_A_ID),
    ).rejects.toThrow(NotFoundException)
  })

  // ─── 7. Stop already confirmed ────────────────────────────────────────────────

  it('throws ConflictException when stop is already confirmed (pickedUpAt set)', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.orderPickupStop.findUnique.mockResolvedValue(
      makeStop(MERCHANT_A_ID, new Date(), 1),
    )

    await expect(
      service.confirmMerchantPickup(ORDER_ID, DRIVER_USER_ID, MERCHANT_A_ID),
    ).rejects.toThrow(ConflictException)
  })
})
