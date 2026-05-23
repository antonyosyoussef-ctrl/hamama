/**
 * MerchantAnalyticsService unit tests — Story 13-2: Merchant Analytics Dashboard
 *
 * Tests:
 *   1. getAnalytics — returns cached result when Redis has entry
 *   2. getAnalytics — calls computeAnalytics and caches when no Redis entry
 *   3. computeAnalytics — throws NotFoundException when merchant not found
 *   4. delta calculation — positive delta when current > previous
 *   5. delta calculation — negative delta when current < previous
 *   6. delta returns null when previous period has zero revenue
 */
import { NotFoundException } from '@nestjs/common'
import { MerchantAnalyticsService } from '../merchant-analytics.service'
import type { PrismaService } from '../../../prisma/prisma.service'
import type { RedisService } from '../../redis/redis.service'

describe('MerchantAnalyticsService', () => {
  let service: MerchantAnalyticsService
  let prisma: jest.Mocked<Pick<PrismaService, 'merchant' | '$queryRaw'>>
  let redis: jest.Mocked<Pick<RedisService, 'get' | 'set'>>

  function makeAnalyticsSummary(overrides: Partial<Record<string, unknown>> = {}) {
    return JSON.stringify({
      periodDays: 30,
      totalRevenueEgp: 5000,
      totalOrders: 40,
      deltaRevenuePct: 10,
      dailyRevenue: [],
      peakHours: [],
      topProducts: [],
      ...overrides,
    })
  }

  beforeEach(() => {
    prisma = {
      merchant: {
        findFirst: jest.fn(),
      } as unknown as jest.Mocked<PrismaService['merchant']>,
      $queryRaw: jest.fn(),
    }

    redis = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
    }

    service = new MerchantAnalyticsService(
      prisma as unknown as PrismaService,
      redis as unknown as RedisService,
    )
  })

  // ─── 1. Returns cached result ────────────────────────────────────────────────

  it('returns cached result from Redis without hitting Prisma', async () => {
    redis.get = jest.fn().mockResolvedValue(makeAnalyticsSummary({ totalOrders: 99 }))
    ;(prisma.merchant.findFirst as jest.Mock).mockResolvedValue({ id: 'merchant-1' })

    const result = await service.getAnalytics('user-1', 30)

    expect(result.totalOrders).toBe(99)
    expect(prisma.$queryRaw).not.toHaveBeenCalled()
  })

  // ─── 2. Computes and caches when no Redis entry ──────────────────────────────

  it('computes and stores to Redis when no cache exists', async () => {
    redis.get = jest.fn().mockResolvedValue(null)
    ;(prisma.merchant.findFirst as jest.Mock).mockResolvedValue({ id: 'merchant-1' })

    // Mock all 4 queryRaw calls: dailyRevenue, prevRevenue, peakHours, topProducts
    ;(prisma.$queryRaw as jest.Mock)
      .mockResolvedValueOnce([{ date: '2025-01-01', revenue_egp: '1000', orders: '5' }]) // daily
      .mockResolvedValueOnce([{ revenue_egp: '800' }])                                   // prev
      .mockResolvedValueOnce([])                                                           // peak
      .mockResolvedValueOnce([])                                                           // top products

    const result = await service.getAnalytics('user-1', 30)

    expect(result.totalRevenueEgp).toBe(1000)
    expect(result.totalOrders).toBe(5)
    expect(redis.set).toHaveBeenCalledWith(
      'merchant_analytics:merchant-1:30',
      expect.any(String),
      300,
    )
  })

  // ─── 3. Throws NotFoundException when merchant not found ─────────────────────

  it('throws NotFoundException when merchant is not found', async () => {
    ;(prisma.merchant.findFirst as jest.Mock).mockResolvedValue(null)

    await expect(service.getAnalytics('nonexistent-user', 30)).rejects.toThrow(NotFoundException)
  })

  // ─── 4. Delta positive ───────────────────────────────────────────────────────

  it('computes positive deltaRevenuePct when current revenue > previous', async () => {
    ;(prisma.merchant.findFirst as jest.Mock).mockResolvedValue({ id: 'merchant-1' })
    ;(prisma.$queryRaw as jest.Mock)
      .mockResolvedValueOnce([{ date: '2025-01-01', revenue_egp: '1100', orders: '10' }])
      .mockResolvedValueOnce([{ revenue_egp: '1000' }]) // previous = 1000
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])

    const result = await service.getAnalytics('user-1', 30)

    expect(result.deltaRevenuePct).toBe(10) // (1100-1000)/1000 * 100 = 10%
  })

  // ─── 5. Delta negative ───────────────────────────────────────────────────────

  it('computes negative deltaRevenuePct when current revenue < previous', async () => {
    ;(prisma.merchant.findFirst as jest.Mock).mockResolvedValue({ id: 'merchant-1' })
    ;(prisma.$queryRaw as jest.Mock)
      .mockResolvedValueOnce([{ date: '2025-01-01', revenue_egp: '800', orders: '8' }])
      .mockResolvedValueOnce([{ revenue_egp: '1000' }]) // previous = 1000
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])

    const result = await service.getAnalytics('user-1', 30)

    expect(result.deltaRevenuePct).toBe(-20) // (800-1000)/1000 * 100 = -20%
  })

  // ─── 6. Delta null when previous period is zero ──────────────────────────────

  it('returns deltaRevenuePct=null when previous period has zero revenue', async () => {
    ;(prisma.merchant.findFirst as jest.Mock).mockResolvedValue({ id: 'merchant-1' })
    ;(prisma.$queryRaw as jest.Mock)
      .mockResolvedValueOnce([{ date: '2025-01-01', revenue_egp: '500', orders: '5' }])
      .mockResolvedValueOnce([{ revenue_egp: '0' }]) // previous = 0
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])

    const result = await service.getAnalytics('user-1', 30)

    expect(result.deltaRevenuePct).toBeNull()
  })
})
