/**
 * Unit Tests — OrdersService.deliverOrder — Story 7.5 AC5
 *
 * Trusted contact SMS is sent (fire-and-forget) after successful delivery
 * when the customer is_senior and has a trustedContactPhone.
 */
import { Test, TestingModule } from '@nestjs/testing'
import { OrdersService } from '../orders.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'
import { StorageService } from '../../storage/storage.service'
import { OrdersGateway } from '../orders.gateway'
import { SmsService } from '../../sms/sms.service'

// ─── Constants ────────────────────────────────────────────────────────────────

const DRIVER_USER_ID = 'driver-user-uuid'
const DRIVER_ID = 'driver-uuid'
const ORDER_ID = 'order-uuid'
const CUSTOMER_ID = 'customer-uuid'
const NBR_ID = 'nbr-uuid'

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

describe('OrdersService — deliverOrder — Story 7.5 AC5 (trusted contact SMS)', () => {
  let service: OrdersService
  let prisma: Record<string, any>
  let storage: Record<string, any>
  let fcm: Record<string, any>
  let sms: Record<string, any>

  beforeEach(async () => {
    prisma = {
      order: { findUnique: jest.fn(), update: jest.fn(), count: jest.fn().mockResolvedValue(1) },
      driver: { findUnique: jest.fn() },
      orderStatusHistory: { create: jest.fn() },
      orderItem: { findFirst: jest.fn() },
      user: { findUnique: jest.fn() },
      customerCoupon: { upsert: jest.fn() },
      $transaction: jest.fn((fn: (tx: any) => Promise<any>) => fn(prisma)),
    }

    storage = { uploadFile: jest.fn().mockResolvedValue(undefined) }
    fcm = { sendToToken: jest.fn().mockResolvedValue(true) }
    sms = { sendTrustedContactNotification: jest.fn().mockResolvedValue({ success: true, provider: 'twilio' }) }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: PrismaService, useValue: prisma },
        { provide: FcmService, useValue: fcm },
        { provide: StorageService, useValue: storage },
        { provide: OrdersGateway, useValue: { emitOrderStatusChanged: jest.fn(), emitStatusChanged: jest.fn() } },
        { provide: SmsService, useValue: sms },
      ],
    }).compile()

    service = module.get<OrdersService>(OrdersService)
  })

  // ─── AC5: trusted contact SMS ─────────────────────────────────────────────

  it('AC5 — sends SMS to trusted contact when senior customer has trustedContactPhone', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.driver.findUnique.mockResolvedValue(makeDriver())
    prisma.user.findUnique.mockResolvedValue({
      fcmToken: 'fcm-tok',
      isSenior: true,
      trustedContactPhone: '01098765432',
      phone: '01012345678',
    })
    prisma.orderItem.findFirst.mockResolvedValue({
      merchant: { name: 'محل البركة' },
    })

    await service.deliverOrder(
      ORDER_ID,
      DRIVER_USER_ID,
      Buffer.from('photo'),
      'image/jpeg',
    )

    // Allow fire-and-forget microtasks to flush
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(sms.sendTrustedContactNotification).toHaveBeenCalledWith(
      '01098765432',
      expect.objectContaining({ merchantName: 'محل البركة', orderId: ORDER_ID }),
    )
  })

  it('AC5 — does NOT send SMS when customer is not senior', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.driver.findUnique.mockResolvedValue(makeDriver())
    prisma.user.findUnique.mockResolvedValue({
      fcmToken: 'fcm-tok',
      isSenior: false,
      trustedContactPhone: '01098765432',
      phone: '01012345678',
    })

    await service.deliverOrder(
      ORDER_ID,
      DRIVER_USER_ID,
      Buffer.from('photo'),
      'image/jpeg',
    )

    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(sms.sendTrustedContactNotification).not.toHaveBeenCalled()
  })

  it('AC5 — does NOT send SMS when trustedContactPhone is null', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.driver.findUnique.mockResolvedValue(makeDriver())
    prisma.user.findUnique.mockResolvedValue({
      fcmToken: 'fcm-tok',
      isSenior: true,
      trustedContactPhone: null,
      phone: '01012345678',
    })

    await service.deliverOrder(
      ORDER_ID,
      DRIVER_USER_ID,
      Buffer.from('photo'),
      'image/jpeg',
    )

    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(sms.sendTrustedContactNotification).not.toHaveBeenCalled()
  })

  it('AC5 — SMS failure does not throw or block delivery response', async () => {
    prisma.order.findUnique.mockResolvedValue(makeOrder())
    prisma.driver.findUnique.mockResolvedValue(makeDriver())
    prisma.user.findUnique.mockResolvedValue({
      fcmToken: null,
      isSenior: true,
      trustedContactPhone: '01012345678',
      phone: '01099887766',
    })
    prisma.orderItem.findFirst.mockResolvedValue({ merchant: { name: 'محل' } })
    sms.sendTrustedContactNotification.mockRejectedValue(new Error('provider down'))

    // Should NOT throw
    await expect(
      service.deliverOrder(ORDER_ID, DRIVER_USER_ID, Buffer.from('photo'), 'image/jpeg'),
    ).resolves.toMatchObject({ status: 'delivered' })
  })
})
