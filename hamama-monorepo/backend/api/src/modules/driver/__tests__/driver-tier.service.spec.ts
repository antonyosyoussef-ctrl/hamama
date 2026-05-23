/**
 * DriverTierService Unit Tests — Story 6.6: Star Driver Badge & Performance Visibility
 *
 * Tests:
 *  - AC1: promotion to 'star' when avg >= 4.8 over last 50 rated deliveries
 *  - AC3: demotion from 'star' to 'standard' when avg < 4.5 over last 30
 *  - AC3: no demotion when not enough rated deliveries
 *  - AC3: VIP driver is never downgraded by this service
 *  - AC5: audit log entry created for each tier change
 *  - Edge: no promotion when rated deliveries < 50
 */
import { Test, TestingModule } from '@nestjs/testing'
import {
  DriverTierService,
  STAR_PROMOTION_WINDOW,
  STAR_DEMOTION_WINDOW,
  STAR_PROMOTION_THRESHOLD,
  STAR_DEMOTION_THRESHOLD,
} from '../driver-tier.service'
import { PrismaService } from '../../../prisma/prisma.service'

const DRIVER_ID = 'driver-uuid-tier-test'

describe('DriverTierService (Story 6.6)', () => {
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
            driverTierAuditLog: { create: jest.fn() },
            $queryRaw: jest.fn(),
            $transaction: jest.fn(),
          },
        },
      ],
    }).compile()

    service = module.get(DriverTierService)
    prisma = module.get(PrismaService) as jest.Mocked<PrismaService>

    // Default $transaction calls the array of operations
    ;(prisma.$transaction as jest.Mock).mockImplementation((ops: unknown[]) =>
      Promise.all((ops as Array<Promise<unknown>>)),
    )
  })

  // ─── evaluateTier: driver not found ────────────────────────────────────────

  it('logs a warning and returns silently when driver not found', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue(null)

    await expect(service.evaluateTier(DRIVER_ID)).resolves.toBeUndefined()
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  // ─── AC3: VIP guard ────────────────────────────────────────────────────────

  it('never modifies a VIP driver', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
      id: DRIVER_ID,
      tier: 'vip',
    })

    await service.evaluateTier(DRIVER_ID)

    expect(prisma.$queryRaw).not.toHaveBeenCalled()
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  // ─── AC1: promotion — insufficient window ──────────────────────────────────

  it('does not promote standard driver when fewer than 50 rated deliveries', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
      id: DRIVER_ID,
      tier: 'standard',
    })
    // Only 30 rated deliveries — below STAR_PROMOTION_WINDOW
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([
      { avg_rating: 4.9, cnt: BigInt(30) },
    ])

    await service.evaluateTier(DRIVER_ID)

    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  // ─── AC1: promotion — threshold met ────────────────────────────────────────

  it('promotes standard driver to star when avg >= 4.8 over last 50 deliveries', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
      id: DRIVER_ID,
      tier: 'standard',
    })
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([
      { avg_rating: 4.85, cnt: BigInt(STAR_PROMOTION_WINDOW) },
    ])
    ;(prisma.driver.update as jest.Mock).mockResolvedValue({})
    ;(prisma.driverTierAuditLog.create as jest.Mock).mockResolvedValue({})

    await service.evaluateTier(DRIVER_ID)

    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    const [[updateCall, auditCall]] = (prisma.$transaction as jest.Mock).mock.calls
    // update call mutates the driver
    void updateCall
    void auditCall
    // Verify driver.update was called with tier: 'star'
    expect(prisma.driver.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: DRIVER_ID },
        data: { tier: 'star' },
      }),
    )
    // Verify audit log created with correct reason
    expect(prisma.driverTierAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          driverId: DRIVER_ID,
          previousTier: 'standard',
          newTier: 'star',
          reason: 'promoted_to_star',
        }),
      }),
    )
  })

  // ─── AC1: promotion — exactly at threshold ────────────────────────────────

  it('promotes when avg rating is exactly the promotion threshold', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
      id: DRIVER_ID,
      tier: 'standard',
    })
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([
      { avg_rating: STAR_PROMOTION_THRESHOLD, cnt: BigInt(STAR_PROMOTION_WINDOW) },
    ])
    ;(prisma.driver.update as jest.Mock).mockResolvedValue({})
    ;(prisma.driverTierAuditLog.create as jest.Mock).mockResolvedValue({})

    await service.evaluateTier(DRIVER_ID)

    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
  })

  // ─── AC3: demotion — insufficient window ──────────────────────────────────

  it('does not demote star driver when fewer than 30 post-star rated deliveries', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
      id: DRIVER_ID,
      tier: 'star',
    })
    // Only 20 rated deliveries — below STAR_DEMOTION_WINDOW
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([
      { avg_rating: 4.1, cnt: BigInt(20) },
    ])

    await service.evaluateTier(DRIVER_ID)

    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  // ─── AC3: demotion — threshold breached ───────────────────────────────────

  it('demotes star driver to standard when avg < 4.5 over last 30 deliveries', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
      id: DRIVER_ID,
      tier: 'star',
    })
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([
      { avg_rating: 4.3, cnt: BigInt(STAR_DEMOTION_WINDOW) },
    ])
    ;(prisma.driver.update as jest.Mock).mockResolvedValue({})
    ;(prisma.driverTierAuditLog.create as jest.Mock).mockResolvedValue({})

    await service.evaluateTier(DRIVER_ID)

    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(prisma.driver.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: DRIVER_ID },
        data: { tier: 'standard' },
      }),
    )
    expect(prisma.driverTierAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          driverId: DRIVER_ID,
          previousTier: 'star',
          newTier: 'standard',
          reason: 'demoted_to_standard',
        }),
      }),
    )
  })

  // ─── AC3: no demotion when rating stays above threshold ───────────────────

  it('keeps star driver when avg >= 4.5', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
      id: DRIVER_ID,
      tier: 'star',
    })
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([
      { avg_rating: 4.7, cnt: BigInt(STAR_DEMOTION_WINDOW) },
    ])

    await service.evaluateTier(DRIVER_ID)

    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  // ─── AC3: demotion — exactly at demotion threshold (should NOT demote) ────

  it('does not demote when avg is exactly the demotion threshold', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
      id: DRIVER_ID,
      tier: 'star',
    })
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([
      { avg_rating: STAR_DEMOTION_THRESHOLD, cnt: BigInt(STAR_DEMOTION_WINDOW) },
    ])

    await service.evaluateTier(DRIVER_ID)

    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  // ─── getRollingRatingStats: no rated deliveries ────────────────────────────

  it('returns null when driver has no rated deliveries', async () => {
    ;(prisma.$queryRaw as jest.Mock).mockResolvedValue([{ avg_rating: null, cnt: BigInt(0) }])

    const result = await service.getRollingRatingStats(DRIVER_ID, 50)

    expect(result).toBeNull()
  })
})
