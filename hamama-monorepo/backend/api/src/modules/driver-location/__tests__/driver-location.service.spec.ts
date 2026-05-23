/**
 * DriverLocationService unit tests — Story 13-1: Real-time Driver GPS Map
 *
 * Tests:
 *   1. storeLocation — returns DriverLocationUpdate with computed ETA
 *   2. storeLocation — throws NotFoundException when order not found / not assigned to driver
 *   3. ETA calculation — 0 km → 0 minutes; 10 km → 20 minutes
 *   4. getLocation — returns data from Redis when in-process cache is empty
 *   5. getLocation — returns null when Redis key is absent (TTL expired)
 *   6. getLocation — returns null when Redis TTL expired (key gone) even if in-process has stale entry
 */
import { NotFoundException } from '@nestjs/common'
import { DriverLocationService } from '../driver-location.service'
import type { PrismaService } from '../../../prisma/prisma.service'
import type { RedisService } from '../../redis/redis.service'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeOrder(overrides: Record<string, unknown> = {}) {
  return {
    id: 'order-1',
    driverId: 'driver-1',
    deliveryAddress: {
      lat: '30.060',
      lng: '31.250',
    },
    ...overrides,
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('DriverLocationService', () => {
  let service: DriverLocationService
  let prisma: jest.Mocked<Pick<PrismaService, 'order'>>
  let redis: jest.Mocked<Pick<RedisService, 'set' | 'get'>>

  beforeEach(() => {
    prisma = {
      order: {
        findFirst: jest.fn(),
      } as unknown as jest.Mocked<PrismaService['order']>,
    }

    redis = {
      set: jest.fn().mockResolvedValue(undefined),
      get: jest.fn().mockResolvedValue(null),
    }

    service = new DriverLocationService(
      prisma as unknown as PrismaService,
      redis as unknown as RedisService,
    )
  })

  afterEach(() => {
    service.clearInProcessCache()
  })

  // ─── 1. storeLocation — success ─────────────────────────────────────────────

  describe('storeLocation()', () => {
    it('returns DriverLocationUpdate with computed ETA', async () => {
      const order = makeOrder()
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(order)

      const result = await service.storeLocation('driver-1', {
        orderId: 'order-1',
        lat: 30.050,
        lng: 31.250,
      })

      expect(result.orderId).toBe('order-1')
      expect(result.driverId).toBe('driver-1')
      expect(result.lat).toBe(30.050)
      expect(result.lng).toBe(31.250)
      expect(typeof result.etaMinutes).toBe('number')
      expect(result.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    })

    it('stores to Redis with 30 s TTL', async () => {
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(makeOrder())

      await service.storeLocation('driver-1', { orderId: 'order-1', lat: 30.0, lng: 31.0 })

      expect(redis.set).toHaveBeenCalledWith(
        'driver_location:order-1',
        expect.any(String),
        30,
      )
    })

    it('throws NotFoundException when order is not found for this driver', async () => {
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(null)

      await expect(
        service.storeLocation('driver-1', { orderId: 'bad-order', lat: 30.0, lng: 31.0 }),
      ).rejects.toThrow(NotFoundException)
    })
  })

  // ─── 2. ETA calculation ──────────────────────────────────────────────────────

  describe('ETA calculation', () => {
    it('returns 0 etaMinutes when driver is at delivery address', async () => {
      const order = makeOrder({ deliveryAddress: { lat: '30.000', lng: '31.000' } })
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(order)

      const result = await service.storeLocation('driver-1', {
        orderId: 'order-1',
        lat: 30.000,
        lng: 31.000,
      })

      expect(result.etaMinutes).toBe(0)
    })

    it('returns ~20 min ETA for ~10 km distance', async () => {
      // ~10 km north: delta lat ~0.09 deg ≈ 10 km
      const order = makeOrder({ deliveryAddress: { lat: '30.090', lng: '31.000' } })
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(order)

      const result = await service.storeLocation('driver-1', {
        orderId: 'order-1',
        lat: 30.000,
        lng: 31.000,
      })

      // 10 km × 2 min/km = 20 min (±2 tolerance for Haversine approximation)
      expect(result.etaMinutes).toBeGreaterThanOrEqual(18)
      expect(result.etaMinutes).toBeLessThanOrEqual(22)
    })

    it('returns 0 etaMinutes when no delivery address on order', async () => {
      const order = makeOrder({ deliveryAddress: null })
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(order)

      const result = await service.storeLocation('driver-1', {
        orderId: 'order-1',
        lat: 30.0,
        lng: 31.0,
      })

      expect(result.etaMinutes).toBe(0)
    })
  })

  // ─── 3. getLocation ──────────────────────────────────────────────────────────

  describe('getLocation()', () => {
    it('returns null when no data exists in cache or Redis', async () => {
      redis.get = jest.fn().mockResolvedValue(null)
      const result = await service.getLocation('order-x')
      expect(result).toBeNull()
    })

    it('returns DriverLocationUpdate from Redis when in-process cache is empty', async () => {
      const mockUpdate = {
        orderId: 'order-1',
        driverId: 'driver-1',
        lat: 30.0,
        lng: 31.0,
        etaMinutes: 10,
        updatedAt: new Date().toISOString(),
      }
      redis.get = jest.fn().mockResolvedValue(JSON.stringify(mockUpdate))

      const result = await service.getLocation('order-1')

      expect(result).not.toBeNull()
      expect(result?.orderId).toBe('order-1')
      expect(result?.etaMinutes).toBe(10)
    })

    it('returns null when in-process cache has entry but Redis key is gone (TTL expired)', async () => {
      // Seed in-process cache by storing a location first
      const order = makeOrder()
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(order)
      redis.get = jest.fn().mockResolvedValue(null) // Redis returns nothing
      await service.storeLocation('driver-1', { orderId: 'order-1', lat: 30.0, lng: 31.0 })

      // Now simulate Redis TTL expired
      redis.get = jest.fn().mockResolvedValue(null)

      const result = await service.getLocation('order-1')

      expect(result).toBeNull()
    })
  })
})
