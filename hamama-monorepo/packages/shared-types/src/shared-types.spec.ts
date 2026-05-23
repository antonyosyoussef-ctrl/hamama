/**
 * Unit Tests — @hamama/shared-types
 * Story 1.1 AC2 & AC3: Shared types are correctly exported and structurally valid
 *
 * These are runtime shape tests. TypeScript compilation itself (tsc --noEmit)
 * is the primary type-safety gate — these tests verify runtime behavior of
 * the type definitions as values.
 */

import type {
  OrderStatus,
  Order,
  OrderItem,
  BaseSocketEvent,
  OrderStatusChangedEvent,
  NewOrderEvent,
  DriverLocationUpdatedEvent,
  OrderCancelledEvent,
  MerchantStatus,
  Merchant,
  DriverTier,
  DriverStatus,
  Driver,
  Customer,
  CustomerAddress,
  PaymentMethod,
  Neighborhood,
  NearestNeighborhoodDto,
  SaveAddressPayload,
} from '../src/index'

// ─── AC2: OrderStatus — exactly 7 states ──────────────────────────────────

describe('AC2 — OrderStatus type', () => {
  const validStatuses: OrderStatus[] = [
    'pending',
    'accepted',
    'preparing',
    'ready',
    'picked_up',
    'delivered',
    'cancelled',
  ]

  it('has exactly 7 valid states', () => {
    expect(validStatuses).toHaveLength(7)
  })

  it.each(validStatuses)('"%s" is a valid OrderStatus', (status) => {
    expect(typeof status).toBe('string')
  })
})

// ─── AC2: Order interface structural compliance ────────────────────────────

describe('AC2 — Order interface structure', () => {
  const validOrder: Order = {
    id: 'order-001',
    status: 'pending',
    customerId: 'cust-001',
    merchantIds: ['merch-001', 'merch-002'],
    driverId: undefined,
    neighborhoodId: 'neighborhood-maadi',
    items: [],
    totalAmount: 150.5,
    paymentMethod: 'cash_on_delivery',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  it('Order includes required neighborhoodId (multi-tenancy key)', () => {
    expect(validOrder.neighborhoodId).toBe('neighborhood-maadi')
  })

  it('Order merchantIds supports multi-merchant cart (array)', () => {
    expect(Array.isArray(validOrder.merchantIds)).toBe(true)
  })

  it('Order driverId is optional', () => {
    const orderWithDriver: Order = { ...validOrder, driverId: 'driver-001' }
    const orderWithoutDriver: Order = { ...validOrder }
    expect(orderWithDriver.driverId).toBe('driver-001')
    expect(orderWithoutDriver.driverId).toBeUndefined()
  })

  it('OrderItem has all required fields', () => {
    const item: OrderItem = {
      id: 'item-001',
      productId: 'prod-001',
      merchantId: 'merch-001',
      quantity: 2,
      unitPrice: 25.0,
      productName: 'Lemon Soap',
    }
    expect(item.quantity).toBe(2)
    expect(item.unitPrice).toBe(25.0)
  })
})

// ─── AC2: BaseSocketEvent interface ────────────────────────────────────────

describe('AC2 — BaseSocketEvent interface structure', () => {
  const event: BaseSocketEvent = {
    eventId: 'evt-uuid-001',
    timestamp: new Date().toISOString(),
    neighborhoodId: 'neighborhood-zamalek',
  }

  it('has eventId (UUID for deduplication)', () => {
    expect(typeof event.eventId).toBe('string')
  })

  it('has timestamp as ISO 8601 string', () => {
    expect(new Date(event.timestamp).toISOString()).toBe(event.timestamp)
  })

  it('has neighborhoodId (multi-tenancy)', () => {
    expect(typeof event.neighborhoodId).toBe('string')
  })
})

// ─── AC3: All domain types exported from index ────────────────────────────

describe('AC3 — All types exported from @hamama/shared-types barrel', () => {
  it('PaymentMethod covers cash_on_delivery', () => {
    const method: PaymentMethod = 'cash_on_delivery'
    expect(method).toBe('cash_on_delivery')
  })

  it('PaymentMethod covers vodafone_cash', () => {
    const method: PaymentMethod = 'vodafone_cash'
    expect(method).toBe('vodafone_cash')
  })

  it('PaymentMethod covers instapay', () => {
    const method: PaymentMethod = 'instapay'
    expect(method).toBe('instapay')
  })

  it('MerchantStatus has expected values', () => {
    const statuses: MerchantStatus[] = ['pending', 'active', 'suspended', 'inactive']
    expect(statuses).toHaveLength(4)
  })

  it('Merchant includes neighborhoodId for multi-tenancy', () => {
    const merchant: Merchant = {
      id: 'merch-001',
      name: 'Hamama Flowers',
      status: 'active',
      neighborhoodId: 'neighborhood-gharb',
      ownerId: 'user-001',
      phoneNumber: '+20100000001',
      address: '5 Tahrir Square',
      categories: ['flowers', 'gifts'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    expect(merchant.neighborhoodId).toBe('neighborhood-gharb')
  })

  it('DriverTier has standard and premium', () => {
    const tiers: DriverTier[] = ['standard', 'premium']
    expect(tiers).toHaveLength(2)
  })

  it('DriverStatus has offline, available, on_delivery', () => {
    const statuses: DriverStatus[] = ['offline', 'available', 'on_delivery']
    expect(statuses).toHaveLength(3)
  })

  it('Driver includes idVerified boolean field', () => {
    const driver: Driver = {
      id: 'driver-001',
      fullName: 'Ahmed Mohamed',
      phoneNumber: '+20100000002',
      tier: 'standard',
      status: 'available',
      neighborhoodId: 'neighborhood-shubra',
      vehicleType: 'motorcycle',
      idVerified: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    expect(driver.idVerified).toBe(true)
  })

  it('Customer includes savedAddresses array', () => {
    const address: CustomerAddress = {
      id: 'addr-001',
      customerId: 'cust-001',
      neighborhoodId: 'neighborhood-downtown',
      lat: 30.0444,
      lng: 31.2357,
      label: 'المنزل',
      isDefault: true,
    }
    const customer: Customer = {
      id: 'cust-001',
      fullName: 'Sara Ali',
      phoneNumber: '+20100000003',
      neighborhoodId: 'neighborhood-downtown',
      savedAddresses: [address],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    expect(customer.savedAddresses).toHaveLength(1)
    expect(customer.savedAddresses[0]?.isDefault).toBe(true)
  })

  it('OrderStatusChangedEvent extends BaseSocketEvent with order fields', () => {
    const event: OrderStatusChangedEvent = {
      eventId: 'evt-002',
      timestamp: new Date().toISOString(),
      neighborhoodId: 'neighborhood-heliopolis',
      orderId: 'order-002',
      fromStatus: 'pending',
      toStatus: 'accepted',
      changedBy: 'merchant-001',
    }
    expect(event.fromStatus).toBe('pending')
    expect(event.toStatus).toBe('accepted')
  })

  it('NewOrderEvent includes merchantId and itemCount', () => {
    const event: NewOrderEvent = {
      eventId: 'evt-003',
      timestamp: new Date().toISOString(),
      neighborhoodId: 'neighborhood-nasr-city',
      orderId: 'order-003',
      merchantId: 'merch-002',
      itemCount: 3,
      totalAmount: 200,
    }
    expect(event.itemCount).toBe(3)
  })

  it('DriverLocationUpdatedEvent has lat, lng, optional accuracyMeters', () => {
    const event: DriverLocationUpdatedEvent = {
      eventId: 'evt-004',
      timestamp: new Date().toISOString(),
      neighborhoodId: 'neighborhood-mohandessin',
      driverId: 'driver-002',
      lat: 30.06,
      lng: 31.21,
    }
    expect(event.lat).toBe(30.06)
    expect(event.accuracyMeters).toBeUndefined()
  })

  it('OrderCancelledEvent includes cancelledBy and reason', () => {
    const event: OrderCancelledEvent = {
      eventId: 'evt-005',
      timestamp: new Date().toISOString(),
      neighborhoodId: 'neighborhood-dokki',
      orderId: 'order-005',
      cancelledBy: 'customer-001',
      reason: 'Changed my mind',
    }
    expect(event.reason).toBe('Changed my mind')
  })
})

// ─── Story 3.1: Neighborhood types ────────────────────────────────────────

describe('Story 3.1 — Neighborhood types', () => {
  it('Neighborhood has all required fields including neighborhoodId for multi-tenancy', () => {
    const neighborhood: Neighborhood = {
      id: 'n-001',
      name: 'Maadi',
      displayNameAr: 'شارع الجيش',
      centerLat: 29.961,
      centerLng: 31.257,
      radiusKm: 2.0,
      neighborhoodId: 'n-001',
      isActive: true,
      createdAt: new Date().toISOString(),
    }
    expect(neighborhood.displayNameAr).toBe('شارع الجيش')
    expect(neighborhood.neighborhoodId).toBe(neighborhood.id)
  })

  it('NearestNeighborhoodDto returns id, displayNameAr, activeShopCount', () => {
    const dto: NearestNeighborhoodDto = {
      id: 'n-001',
      displayNameAr: 'شارع الجيش',
      activeShopCount: 12,
    }
    expect(dto.activeShopCount).toBe(12)
  })

  it('SaveAddressPayload requires lat, lng, neighborhoodId, isDefault', () => {
    const payload: SaveAddressPayload = {
      lat: 29.961,
      lng: 31.257,
      neighborhoodId: 'n-001',
      isDefault: true,
    }
    expect(payload.isDefault).toBe(true)
    expect(payload.label).toBeUndefined()
  })

  it('CustomerAddress has customerId and neighborhoodId (multi-tenancy)', () => {
    const address: CustomerAddress = {
      id: 'addr-001',
      customerId: 'cust-001',
      neighborhoodId: 'n-001',
      lat: 29.961,
      lng: 31.257,
      isDefault: true,
    }
    expect(address.customerId).toBe('cust-001')
    expect(address.label).toBeUndefined()
  })
})
