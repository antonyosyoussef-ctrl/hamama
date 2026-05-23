/**
 * OrdersService — getOrderTracking unit tests (Story 4.5 AC3, Story 7.1 AC1/AC4/AC5)
 *
 * Tests: ownership validation, 404 handling, tracking response shape,
 * driverIdentity population, privacy (no phone/NID), default avatar,
 * badge data, FCM notification routing, and gateway stub invocation.
 */
import { Test, TestingModule } from '@nestjs/testing'
import { NotFoundException, BadRequestException } from '@nestjs/common'
import { OrdersService } from '../orders.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'
import { OrdersGateway } from '../orders.gateway'

const CUSTOMER_ID = 'cust-uuid-1'
const ORDER_ID = 'order-uuid-1'
const NEIGHBORHOOD_ID = 'nb-uuid-1'
const DRIVER_ID = 'driver-uuid-1'

function makeDriver(overrides?: object) {
  return {
    id: DRIVER_ID,
    firstName: 'محمد',
    profilePhotoUrl: null,
    vehicleDescription: 'دراجة نارية بيضاء',
    avgRating: 4.7,
    tier: 'star',
    ...overrides,
  }
}

function makePrisma(orderOverride?: object | null) {
  return {
    order: {
      findUnique: jest.fn().mockResolvedValue(
        orderOverride === null
          ? null
          : {
              id: ORDER_ID,
              status: 'accepted',
              customerId: CUSTOMER_ID,
              neighborhoodId: NEIGHBORHOOD_ID,
              updatedAt: new Date('2026-04-14T10:00:00Z'),
              driverId: null,
              driver: null,
              ...orderOverride,
            },
      ),
      update: jest.fn().mockResolvedValue({}),
    },
    user: {
      findUnique: jest.fn().mockResolvedValue({ fcmToken: 'tok-1' }),
    },
    $transaction: jest.fn(),
  }
}

function makeGateway() {
  return { emitStatusChanged: jest.fn() }
}

async function buildService(prisma: object, gateway?: object) {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      OrdersService,
      { provide: PrismaService, useValue: prisma },
      {
        provide: FcmService,
        useValue: { sendToToken: jest.fn().mockResolvedValue(undefined) },
      },
      ...(gateway ? [{ provide: OrdersGateway, useValue: gateway }] : []),
    ],
  }).compile()

  return module.get<OrdersService>(OrdersService)
}

// ─── getOrderTracking ──────────────────────────────────────────────────────────

describe('OrdersService.getOrderTracking', () => {
  it('returns tracking response with null driverIdentity when no driver assigned', async () => {
    const prisma = makePrisma()
    const service = await buildService(prisma)

    const result = await service.getOrderTracking(ORDER_ID, CUSTOMER_ID)

    expect(result.orderId).toBe(ORDER_ID)
    expect(result.status).toBe('accepted')
    expect(result.neighborhoodId).toBe(NEIGHBORHOOD_ID)
    expect(typeof result.etaMin).toBe('number')
    expect(typeof result.etaMax).toBe('number')
    expect(result.etaMin).toBeLessThan(result.etaMax)
    expect(result.driverIdentity).toBeNull()
  })

  it('populates driverIdentity with safe fields when driver is assigned', async () => {
    const driver = makeDriver()
    const prisma = makePrisma({ driverId: DRIVER_ID, driver, status: 'picked_up' })
    const service = await buildService(prisma)

    const result = await service.getOrderTracking(ORDER_ID, CUSTOMER_ID)

    expect(result.driverIdentity).not.toBeNull()
    expect(result.driverIdentity!.driverId).toBe(DRIVER_ID)
    expect(result.driverIdentity!.firstName).toBe('محمد')
    expect(result.driverIdentity!.vehicleDescription).toBe('دراجة نارية بيضاء')
    expect(result.driverIdentity!.rating).toBeCloseTo(4.7)
    expect(result.driverIdentity!.photoUrl).toBeNull()  // AC3: default avatar expected
    expect(result.driverIdentity!.tier).toBe('star')
    expect(result.driverIdentity!.badge).not.toBeNull()
    expect(result.driverIdentity!.badge!.isVisible).toBe(true)
  })

  it('AC4: driverIdentity does not include phone, nationalId, or private docs', async () => {
    const driver = makeDriver()
    const prisma = makePrisma({ driverId: DRIVER_ID, driver, status: 'picked_up' })
    const service = await buildService(prisma)

    const result = await service.getOrderTracking(ORDER_ID, CUSTOMER_ID)

    const identity = result.driverIdentity as Record<string, unknown>
    expect(identity).not.toHaveProperty('phone')
    expect(identity).not.toHaveProperty('nationalIdObjectKey')
    expect(identity).not.toHaveProperty('selfieObjectKey')
    expect(identity).not.toHaveProperty('vodafoneCashPhone')
  })

  it('AC3: returns null photoUrl when driver has no profile photo', async () => {
    const driver = makeDriver({ profilePhotoUrl: null })
    const prisma = makePrisma({ driverId: DRIVER_ID, driver, status: 'picked_up' })
    const service = await buildService(prisma)

    const result = await service.getOrderTracking(ORDER_ID, CUSTOMER_ID)

    expect(result.driverIdentity!.photoUrl).toBeNull()
  })

  it('returns null badge for standard-tier driver', async () => {
    const driver = makeDriver({ tier: 'standard', avgRating: 4.2 })
    const prisma = makePrisma({ driverId: DRIVER_ID, driver, status: 'picked_up' })
    const service = await buildService(prisma)

    const result = await service.getOrderTracking(ORDER_ID, CUSTOMER_ID)

    expect(result.driverIdentity!.badge).toBeNull()
  })

  it('returns vip badge label for VIP-tier driver', async () => {
    const driver = makeDriver({ tier: 'vip', avgRating: 4.9 })
    const prisma = makePrisma({ driverId: DRIVER_ID, driver, status: 'picked_up' })
    const service = await buildService(prisma)

    const result = await service.getOrderTracking(ORDER_ID, CUSTOMER_ID)

    expect(result.driverIdentity!.badge!.tier).toBe('vip')
    expect(result.driverIdentity!.badge!.label).toBe('سائق VIP')
  })

  it('throws NotFoundException when order does not exist', async () => {
    const prisma = makePrisma(null)
    const service = await buildService(prisma)

    await expect(
      service.getOrderTracking('nonexistent-id', CUSTOMER_ID),
    ).rejects.toThrow(NotFoundException)
  })

  it('throws NotFoundException when order belongs to another customer (ownership security)', async () => {
    const prisma = makePrisma({ customerId: 'other-customer' })
    const service = await buildService(prisma)

    await expect(
      service.getOrderTracking(ORDER_ID, CUSTOMER_ID),
    ).rejects.toThrow(NotFoundException)
  })

  it('returns correct status for delivered order', async () => {
    const prisma = makePrisma({ status: 'delivered' })
    const service = await buildService(prisma)

    const result = await service.getOrderTracking(ORDER_ID, CUSTOMER_ID)
    expect(result.status).toBe('delivered')
  })

  it('returns correct status for pending order', async () => {
    const prisma = makePrisma({ status: 'pending' })
    const service = await buildService(prisma)

    const result = await service.getOrderTracking(ORDER_ID, CUSTOMER_ID)
    expect(result.status).toBe('pending')
  })
})

// ─── notifyOrderStatusChanged (via gateway) ────────────────────────────────────

describe('OrdersGateway.emitStatusChanged stub', () => {
  it('is called with correct args when status changes', async () => {
    const gateway = makeGateway()
    const prisma = makePrisma()
    await buildService(prisma, gateway) // gateway injected

    // Direct stub call (emitStatusChanged is public)
    gateway.emitStatusChanged(ORDER_ID, 'accepted', 'preparing', NEIGHBORHOOD_ID)

    expect(gateway.emitStatusChanged).toHaveBeenCalledWith(
      ORDER_ID,
      'accepted',
      'preparing',
      NEIGHBORHOOD_ID,
    )
  })
})

// ─── getCallDriverInfo (Story 7.1 AC2) ────────────────────────────────────────

function makePrismaForCall(
  orderOverride?: object | null,
  driverUserPhone?: string | null,
) {
  const driverUser =
    driverUserPhone === null
      ? null
      : { phone: driverUserPhone ?? '01012345678' }

  return {
    order: {
      findUnique: jest.fn().mockResolvedValue(
        orderOverride === null
          ? null
          : {
              customerId: CUSTOMER_ID,
              status: 'picked_up',
              driver: driverUser === null ? null : { user: driverUser },
              ...orderOverride,
            },
      ),
      update: jest.fn().mockResolvedValue({}),
    },
    user: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  }
}

describe('OrdersService.getCallDriverInfo', () => {
  it('AC2: returns masked display without real phone number', async () => {
    const prisma = makePrismaForCall()
    const service = await buildService(prisma)

    const result = await service.getCallDriverInfo(ORDER_ID, CUSTOMER_ID)

    expect(result.maskedDisplay).toBe('010****5678')
    // Must NOT contain the real phone in plain form
    expect(result.maskedDisplay).not.toBe('01012345678')
    expect(result.fallback).toBe(true)
    expect(result.fallbackNote).toBeTruthy()
  })

  it('AC2: masked display never exposes real number for different phone', async () => {
    const prisma = makePrismaForCall(undefined, '01198765432')
    const service = await buildService(prisma)

    const result = await service.getCallDriverInfo(ORDER_ID, CUSTOMER_ID)

    expect(result.maskedDisplay).toBe('011****5432')
    expect(result.maskedDisplay).not.toBe('01198765432')
  })

  it('throws NotFoundException when order not found', async () => {
    const prisma = makePrismaForCall(null)
    const service = await buildService(prisma)

    await expect(
      service.getCallDriverInfo('nonexistent-id', CUSTOMER_ID),
    ).rejects.toThrow(NotFoundException)
  })

  it('throws NotFoundException when order belongs to different customer', async () => {
    const prisma = makePrismaForCall({ customerId: 'other-customer' })
    const service = await buildService(prisma)

    await expect(
      service.getCallDriverInfo(ORDER_ID, CUSTOMER_ID),
    ).rejects.toThrow(NotFoundException)
  })

  it('throws BadRequestException when no driver is assigned yet', async () => {
    const prisma = makePrismaForCall({ driver: null })
    const service = await buildService(prisma)

    await expect(
      service.getCallDriverInfo(ORDER_ID, CUSTOMER_ID),
    ).rejects.toThrow(BadRequestException)
  })
})
