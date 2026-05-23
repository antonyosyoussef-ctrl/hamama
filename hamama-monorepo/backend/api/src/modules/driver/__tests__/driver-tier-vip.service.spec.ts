/**
 * DriverTierService VIP Unit Tests — Story 6.7: VIP Driver Tier & Progression Screen
 *
 * Tests:
 *  - AC4: meetsVipCriteria returns true only when all three criteria are satisfied
 *  - AC4: upgradeToVip applies tier change and writes audit log
 *  - AC5: evaluateVipRetention sends 7-day warning on first metrics drop
 *  - AC5: evaluateVipRetention applies downgrade after grace period expires
 *  - AC5: evaluateVipRetention does NOT downgrade within grace period
 *  - AC7: audit log entries written for every state change and warning
 *  - getCompletionRate: returns correct fraction from SQL result
 *  - getTierProgressMetrics: aggregates all metrics correctly
 */
import { Test, TestingModule } from '@nestjs/testing'
import {
  DriverTierService,
  VIP_PROMOTION_WINDOW,
  VIP_PROMOTION_THRESHOLD,
  VIP_COMPLETION_RATE_THRESHOLD,
  VIP_TENURE_MONTHS,
  VIP_DOWNGRADE_GRACE_DAYS,
} from '../driver-tier.service'
import { PrismaService } from '../../../prisma/prisma.service'

const DRIVER_ID = 'driver-uuid-vip-test'
const THREE_MONTHS_AGO = new Date(Date.now() - (VIP_TENURE_MONTHS * 30.44 + 1) * 24 * 60 * 60 * 1000)
const ONE_MONTH_AGO = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

describe('DriverTierService — VIP (Story 6.7)', () => {
  let service: DriverTierService
  let prisma: jest.Mocked<PrismaService>

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DriverTierService,
        {
          provide: PrismaService,
          useValue: {
            driver: { findUnique: jest.fn(), update: jest.fn() },
            driverTierAuditLog: { create: jest.fn(), findFirst: jest.fn() },
            $queryRaw: jest.fn(),
            $transaction: jest.fn(),
          },
        },
      ],
    }).compile()

    service = module.get(DriverTierService)
    prisma = module.get(PrismaService) as jest.Mocked<PrismaService>

    ;(prisma.$transaction as jest.Mock).mockImplementation((ops: unknown[]) =>
      Promise.all((ops as Array<Promise<unknown>>)),
    )
    ;(prisma.driver.update as jest.Mock).mockResolvedValue({})
    ;(prisma.driverTierAuditLog.create as jest.Mock).mockResolvedValue({})
  })

  // ── getCompletionRate ────────────────────────────────────────────────────

  it('returns correct completion rate from SQL result', async () => {
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValueOnce([
      { delivered_count: BigInt(95), total_count: BigInt(100) },
    ])
    const rate = await service.getCompletionRate(DRIVER_ID)
    expect(rate).toBeCloseTo(0.95)
  })

  it('returns 1.0 when no assigned orders exist', async () => {
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValueOnce([
      { delivered_count: BigInt(0), total_count: BigInt(0) },
    ])
    const rate = await service.getCompletionRate(DRIVER_ID)
    expect(rate).toBe(1.0)
  })

  // ── meetsVipCriteria ─────────────────────────────────────────────────────

  it('returns false when rated delivery count < VIP_PROMOTION_WINDOW', async () => {
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([
      { avg_rating: VIP_PROMOTION_THRESHOLD, cnt: BigInt(VIP_PROMOTION_WINDOW - 1) },
    ])
    const result = await service.meetsVipCriteria(DRIVER_ID, THREE_MONTHS_AGO)
    expect(result).toBe(false)
  })

  it('returns false when avg rating < VIP_PROMOTION_THRESHOLD', async () => {
    // First $queryRaw call: getRollingRatingStats (avg below threshold)
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValueOnce([
      { avg_rating: VIP_PROMOTION_THRESHOLD - 0.01, cnt: BigInt(VIP_PROMOTION_WINDOW) },
    ])
    const result = await service.meetsVipCriteria(DRIVER_ID, THREE_MONTHS_AGO)
    expect(result).toBe(false)
  })

  it('returns false when completion rate < VIP_COMPLETION_RATE_THRESHOLD', async () => {
    // getRollingRatingStats returns passing values
    ;(prisma.$queryRaw as jest.Mock)
      .mockResolvedValueOnce([
        { avg_rating: VIP_PROMOTION_THRESHOLD, cnt: BigInt(VIP_PROMOTION_WINDOW) },
      ])
      // getCompletionRate returns below threshold
      .mockResolvedValueOnce([
        { delivered_count: BigInt(94), total_count: BigInt(100) },
      ])
    const result = await service.meetsVipCriteria(DRIVER_ID, THREE_MONTHS_AGO)
    expect(result).toBe(false)
  })

  it('returns false when tenure < VIP_TENURE_MONTHS', async () => {
    ;(prisma.$queryRaw as jest.Mock)
      .mockResolvedValueOnce([
        { avg_rating: VIP_PROMOTION_THRESHOLD, cnt: BigInt(VIP_PROMOTION_WINDOW) },
      ])
      .mockResolvedValueOnce([
        { delivered_count: BigInt(96), total_count: BigInt(100) },
      ])
    const result = await service.meetsVipCriteria(DRIVER_ID, ONE_MONTH_AGO) // only 1 month tenure
    expect(result).toBe(false)
  })

  it('returns true when all VIP criteria are met', async () => {
    ;(prisma.$queryRaw as jest.Mock)
      .mockResolvedValueOnce([
        { avg_rating: 4.95, cnt: BigInt(220) },
      ])
      .mockResolvedValueOnce([
        { delivered_count: BigInt(98), total_count: BigInt(100) },
      ])
    const result = await service.meetsVipCriteria(DRIVER_ID, THREE_MONTHS_AGO)
    expect(result).toBe(true)
  })

  // ── upgradeToVip (AC4) ───────────────────────────────────────────────────

  it('applies tier change to vip and writes audit log', async () => {
    await service.upgradeToVip(DRIVER_ID, null)

    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(prisma.driver.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: DRIVER_ID },
        data: { tier: 'vip' },
      }),
    )
    expect(prisma.driverTierAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          driverId: DRIVER_ID,
          previousTier: 'star',
          newTier: 'vip',
          reason: 'promoted_to_vip',
        }),
      }),
    )
  })

  // ── evaluateVipRetention — warning issued (AC5) ──────────────────────────

  it('writes vip_downgrade_warning audit entry when criteria first drop', async () => {
    // Metrics fail (insufficient count)
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([
      { avg_rating: 4.7, cnt: BigInt(50) }, // below window and threshold
    ])
    // No existing warning
    ;(prisma.driverTierAuditLog.findFirst as jest.Mock).mockResolvedValue(null)

    await service.evaluateVipRetention(DRIVER_ID, THREE_MONTHS_AGO, null)

    expect(prisma.driverTierAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          driverId: DRIVER_ID,
          previousTier: 'vip',
          newTier: 'vip',
          reason: 'vip_downgrade_warning',
        }),
      }),
    )
    // No tier change yet — driver stays VIP
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  // ── evaluateVipRetention — within grace period, no action (AC5) ──────────

  it('does not downgrade VIP driver when grace period has not elapsed', async () => {
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([
      { avg_rating: 4.7, cnt: BigInt(50) },
    ])
    // Warning was issued 2 days ago — grace period not expired
    const twoDAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)
    ;(prisma.driverTierAuditLog.findFirst as jest.Mock).mockResolvedValue({
      changedAt: twoDAgo,
    })

    await service.evaluateVipRetention(DRIVER_ID, THREE_MONTHS_AGO, null)

    expect(prisma.$transaction).not.toHaveBeenCalled()
    expect(prisma.driverTierAuditLog.create).not.toHaveBeenCalled()
  })

  // ── evaluateVipRetention — downgrade after grace period (AC5) ────────────

  it('applies demoted_to_star after grace period elapses', async () => {
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([
      { avg_rating: 4.7, cnt: BigInt(50) },
    ])
    // Warning was issued VIP_DOWNGRADE_GRACE_DAYS + 1 day ago
    const warningAt = new Date(
      Date.now() - (VIP_DOWNGRADE_GRACE_DAYS + 1) * 24 * 60 * 60 * 1000,
    )
    ;(prisma.driverTierAuditLog.findFirst as jest.Mock).mockResolvedValue({
      changedAt: warningAt,
    })

    await service.evaluateVipRetention(DRIVER_ID, THREE_MONTHS_AGO, null)

    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(prisma.driver.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: DRIVER_ID },
        data: { tier: 'star' },
      }),
    )
    expect(prisma.driverTierAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          driverId: DRIVER_ID,
          previousTier: 'vip',
          newTier: 'star',
          reason: 'demoted_to_star',
        }),
      }),
    )
  })

  // ── evaluateVipRetention — metrics still pass → no action ────────────────

  it('does not issue warning or downgrade when VIP criteria still met', async () => {
    ;(prisma.$queryRaw as jest.Mock)
      .mockResolvedValueOnce([
        { avg_rating: 4.95, cnt: BigInt(220) },
      ])
      .mockResolvedValueOnce([
        { delivered_count: BigInt(98), total_count: BigInt(100) },
      ])

    await service.evaluateVipRetention(DRIVER_ID, THREE_MONTHS_AGO, null)

    expect(prisma.driverTierAuditLog.create).not.toHaveBeenCalled()
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  // ── getTierProgressMetrics ───────────────────────────────────────────────

  it('aggregates all metrics and returns correct tenureMonths', async () => {
    const fourMonthsAgo = new Date(Date.now() - 4 * 30.44 * 24 * 60 * 60 * 1000 - 500)

    // stats50 and stats200 share same SQL mock (called twice)
    ;(prisma.$queryRaw as jest.Mock)
      .mockResolvedValueOnce([{ avg_rating: 4.85, cnt: BigInt(60) }])  // stats50
      .mockResolvedValueOnce([{ avg_rating: 4.91, cnt: BigInt(210) }]) // stats200
      .mockResolvedValueOnce([
        { delivered_count: BigInt(96), total_count: BigInt(100) },    // completionRate
      ])

    const result = await service.getTierProgressMetrics(DRIVER_ID, fourMonthsAgo)

    expect(result.rollingRating50).toBeCloseTo(4.85)
    expect(result.rollingRating200).toBeCloseTo(4.91)
    expect(result.ratedDeliveryCount).toBe(210)
    expect(result.completionRate).toBeCloseTo(0.96)
    expect(result.tenureMonths).toBe(4)
  })
})
