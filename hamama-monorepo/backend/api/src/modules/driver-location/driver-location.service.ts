/**
 * DriverLocationService — Story 13-1: Real-time Driver GPS Map
 *
 * Stores the latest driver GPS position for an active order in:
 *   1. An in-process Map for zero-latency local reads (same pod).
 *   2. Redis SETEX 30 s TTL so the CustomerGuard GET never serves stale data
 *      after a driver stops pushing (e.g. app crash, order delivered).
 *
 * ETA computation: Euclidean distance (Haversine) × 2 min/km — rough but
 * avoids external routing API. Acceptable for Story 13-1 scope.
 */
import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { RedisService } from '../redis/redis.service'
import type { DriverLocationUpdate, PushDriverLocationRequest } from '@hamama/shared-types'

const LOCATION_TTL_SECONDS = 30
const REDIS_KEY_PREFIX = 'driver_location:'

/** Haversine distance in km between two lat/lng points. */
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

@Injectable()
export class DriverLocationService {
  /** In-process cache: orderId → latest DriverLocationUpdate */
  private readonly inProcessCache = new Map<string, DriverLocationUpdate>()

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /**
   * Called by POST /api/v1/driver/location (DriverGuard).
   * Fetches delivery address from DB, computes ETA, stores to in-process Map
   * and Redis.
   */
  async storeLocation(
    driverId: string,
    dto: PushDriverLocationRequest,
  ): Promise<DriverLocationUpdate> {
    const { orderId, lat, lng } = dto

    // Fetch delivery address for ETA calculation
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, driverId },
      include: { deliveryAddress: true },
    })

    if (!order) {
      throw new NotFoundException({
        message: 'Order not found or not assigned to this driver',
        code: 'ORDER_NOT_FOUND',
      })
    }

    let etaMinutes = 0
    if (order.deliveryAddress) {
      const distKm = haversineKm(
        lat,
        lng,
        Number(order.deliveryAddress.lat),
        Number(order.deliveryAddress.lng),
      )
      etaMinutes = Math.round(distKm * 2)
    }

    const update: DriverLocationUpdate = {
      orderId,
      driverId,
      lat,
      lng,
      etaMinutes,
      updatedAt: new Date().toISOString(),
    }

    // In-process cache (latest only)
    this.inProcessCache.set(orderId, update)

    // Redis with TTL — customer GET reads here
    await this.redis.set(
      `${REDIS_KEY_PREFIX}${orderId}`,
      JSON.stringify(update),
      LOCATION_TTL_SECONDS,
    )

    return update
  }

  /**
   * Called by GET /api/v1/orders/:id/driver-location (CustomerGuard).
   * Returns null when no data exists or TTL has expired (driver stale).
   */
  async getLocation(orderId: string): Promise<DriverLocationUpdate | null> {
    // Fast path: in-process cache (only valid within same Node process)
    const cached = this.inProcessCache.get(orderId)
    if (cached) {
      // Verify Redis key still alive (TTL not expired on another replica)
      const redisRaw = await this.redis.get(`${REDIS_KEY_PREFIX}${orderId}`)
      if (!redisRaw) {
        this.inProcessCache.delete(orderId)
        return null
      }
      return cached
    }

    // Fallback: Redis (cross-replica, or after pod restart)
    const raw = await this.redis.get(`${REDIS_KEY_PREFIX}${orderId}`)
    if (!raw) return null

    const update = JSON.parse(raw) as DriverLocationUpdate
    this.inProcessCache.set(orderId, update)
    return update
  }

  /** Exposed for tests. */
  clearInProcessCache(): void {
    this.inProcessCache.clear()
  }
}
