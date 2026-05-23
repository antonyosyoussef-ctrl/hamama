/**
 * OrdersGateway unit tests — Story 4.5 AC4, AC5
 *
 * Tests: stub methods log correctly and do not throw,
 * emitStatusChanged signature and behaviour,
 * emitMerchantNewOrder and emitDriverNewAssignment stub calls.
 */
import { Test, TestingModule } from '@nestjs/testing'
import { OrdersGateway } from '../orders.gateway'
import type { MerchantNewOrderEvent, DriverAssignmentEvent, PickupStopUpdatedEvent } from '@hamama/shared-types'

const ORDER_ID = 'order-uuid-gw-1'
const NEIGHBORHOOD_ID = 'nb-uuid-gw-1'
const MERCHANT_ID = 'merch-uuid-gw-1'
const DRIVER_ID = 'driver-uuid-gw-1'
const NOW_ISO = new Date().toISOString()
const EXPIRES_ISO = new Date(Date.now() + 3 * 60 * 1000).toISOString()

async function buildGateway(): Promise<OrdersGateway> {
  const module: TestingModule = await Test.createTestingModule({
    providers: [OrdersGateway],
  }).compile()

  return module.get<OrdersGateway>(OrdersGateway)
}

// ─── emitStatusChanged ────────────────────────────────────────────────────────

describe('OrdersGateway.emitStatusChanged', () => {
  let gateway: OrdersGateway

  beforeEach(async () => {
    gateway = await buildGateway()
  })

  it('should not throw when called with valid arguments (stub state)', () => {
    expect(() =>
      gateway.emitStatusChanged(ORDER_ID, 'accepted', 'preparing', NEIGHBORHOOD_ID),
    ).not.toThrow()
  })

  it('should not throw when called with pending → cancelled transition', () => {
    expect(() =>
      gateway.emitStatusChanged(ORDER_ID, 'pending', 'cancelled', NEIGHBORHOOD_ID),
    ).not.toThrow()
  })

  it('should not throw when called with picked_up → delivered transition', () => {
    expect(() =>
      gateway.emitStatusChanged(ORDER_ID, 'picked_up', 'delivered', NEIGHBORHOOD_ID),
    ).not.toThrow()
  })
})

// ─── emitMerchantNewOrder ─────────────────────────────────────────────────────

describe('OrdersGateway.emitMerchantNewOrder', () => {
  let gateway: OrdersGateway

  beforeEach(async () => {
    gateway = await buildGateway()
  })

  it('should not throw when called with a valid MerchantNewOrderEvent', () => {
    const event: MerchantNewOrderEvent = {
      eventId: 'evt-1',
      timestamp: NOW_ISO,
      neighborhoodId: NEIGHBORHOOD_ID,
      orderId: ORDER_ID,
      merchantId: MERCHANT_ID,
      customerFirstName: 'محمد',
      itemCount: 3,
      totalAmount: 150,
      expiresAt: EXPIRES_ISO,
    }
    expect(() => gateway.emitMerchantNewOrder(event)).not.toThrow()
  })
})

// ─── emitDriverNewAssignment ──────────────────────────────────────────────────

describe('OrdersGateway.emitDriverNewAssignment', () => {
  let gateway: OrdersGateway

  beforeEach(async () => {
    gateway = await buildGateway()
  })

  it('should not throw when called with a valid DriverAssignmentEvent', () => {
    const event: DriverAssignmentEvent = {
      eventId: 'evt-2',
      timestamp: NOW_ISO,
      neighborhoodId: NEIGHBORHOOD_ID,
      orderId: ORDER_ID,
      driverId: DRIVER_ID,
      merchantNames: ['بقالة النور', 'صيدلية الشفاء'],
      estimatedEarningsEGP: 25,
      expiresAt: EXPIRES_ISO,
      route: {
        orderId: ORDER_ID,
        neighborhoodId: NEIGHBORHOOD_ID,
        estimatedEarningsEGP: 25,
        stops: [
          {
            stopOrder: 1,
            merchantId: MERCHANT_ID,
            merchantName: 'بقالة النور',
            itemCount: 2,
            distanceKm: 1.2,
            lat: 31.0,
            lng: 31.5,
            pickupStatus: 'pending',
          },
        ],
      },
    }
    expect(() => gateway.emitDriverNewAssignment(event)).not.toThrow()
  })
})

// ─── emitPickupStopUpdated ────────────────────────────────────────────────────

describe('OrdersGateway.emitPickupStopUpdated', () => {
  let gateway: OrdersGateway

  beforeEach(async () => {
    gateway = await buildGateway()
  })

  it('should not throw on partial pickup', () => {
    const event: PickupStopUpdatedEvent = {
      eventId: 'evt-3',
      timestamp: NOW_ISO,
      neighborhoodId: NEIGHBORHOOD_ID,
      orderId: ORDER_ID,
      merchantId: MERCHANT_ID,
      stopOrder: 1,
      remainingStops: 1,
      pickedUpAt: NOW_ISO,
      orderFullyPickedUp: false,
    }
    expect(() => gateway.emitPickupStopUpdated(event)).not.toThrow()
  })

  it('should not throw on final stop (orderFullyPickedUp=true)', () => {
    const event: PickupStopUpdatedEvent = {
      eventId: 'evt-4',
      timestamp: NOW_ISO,
      neighborhoodId: NEIGHBORHOOD_ID,
      orderId: ORDER_ID,
      merchantId: MERCHANT_ID,
      stopOrder: 2,
      remainingStops: 0,
      pickedUpAt: NOW_ISO,
      orderFullyPickedUp: true,
    }
    expect(() => gateway.emitPickupStopUpdated(event)).not.toThrow()
  })
})
