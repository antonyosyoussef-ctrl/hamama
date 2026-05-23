/**
 * DriverService.getTierProgress Unit Tests — Story 6.7 AC1–3
 *
 * Tests that the tier-progress endpoint returns correct next-tier gaps
 * for standard, star, and VIP drivers.
 */
import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException } from '@nestjs/common'
import { DriverService, CASHOUT_QUEUE } from '../driver.service'
import { DriverTierService } from '../driver-tier.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { StorageService } from '../../storage/storage.service'
import { getQueueToken } from '@nestjs/bullmq'

const USER_ID = 'firebase-uid-progress-test'
const DRIVER_ID = 'driver-uuid-progress-test'
const THREE_MONTHS_AGO = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000)

const makeMetrics = (overrides: Partial<{
  rollingRating50: number | null
  rollingRating200: number | null
  ratedDeliveryCount: number
  completionRate: number
  tenureMonths: number
}> = {}) => ({
  rollingRating50: 4.7,
  rollingRating200: 4.7,
  ratedDeliveryCount: 30,
  completionRate: 0.9,
  tenureMonths: 4,
  ...overrides,
})

describe('DriverService.getTierProgress (Story 6.7 AC1–3)', () => {
  let service: DriverService
  let prisma: jest.Mocked<PrismaService>
  let driverTierService: jest.Mocked<DriverTierService>

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DriverService,
        {
          provide: PrismaService,
          useValue: {
            driver: { findUnique: jest.fn() },
          },
        },
        {
          provide: StorageService,
          useValue: {},
        },
        {
          provide: DriverTierService,
          useValue: {
            getTierProgressMetrics: jest.fn(),
          },
        },
        {
          provide: getQueueToken(CASHOUT_QUEUE),
          useValue: { add: jest.fn() },
        },
      ],
    }).compile()

    service = module.get(DriverService)
    prisma = module.get(PrismaService) as jest.Mocked<PrismaService>
    driverTierService = module.get(DriverTierService) as jest.Mocked<DriverTierService>
  })

  it('throws BadRequestException when driver not found', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue(null)

    await expect(service.getTierProgress(USER_ID)).rejects.toThrow(BadRequestException)
  })

  it('returns correct nextTierGaps for standard driver with insufficient deliveries', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
      id: DRIVER_ID,
      tier: 'standard',
      createdAt: THREE_MONTHS_AGO,
    })
    ;(driverTierService.getTierProgressMetrics as jest.Mock).mockResolvedValue(
      makeMetrics({ ratedDeliveryCount: 20, rollingRating50: 4.7 }),
    )

    const result = await service.getTierProgress(USER_ID)

    expect(result.currentTier).toBe('standard')
    expect(result.nextTierGaps).not.toBeNull()
    expect(result.nextTierGaps!.ratingsNeededCount).toBe(30) // 50 - 20
    expect(result.nextTierGaps!.ratingGap).toBeCloseTo(0.1)  // 4.8 - 4.7
    expect(result.nextTierGaps!.completionRateGap).toBeNull()
    expect(result.nextTierGaps!.tenureMonthsGap).toBeNull()
  })

  it('returns ratingsNeededCount null when standard driver has enough deliveries', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
      id: DRIVER_ID,
      tier: 'standard',
      createdAt: THREE_MONTHS_AGO,
    })
    ;(driverTierService.getTierProgressMetrics as jest.Mock).mockResolvedValue(
      makeMetrics({ ratedDeliveryCount: 60, rollingRating50: 4.75 }),
    )

    const result = await service.getTierProgress(USER_ID)

    expect(result.nextTierGaps!.ratingsNeededCount).toBeNull()
    expect(result.nextTierGaps!.ratingGap).toBeCloseTo(0.05) // 4.8 - 4.75
  })

  it('returns correct nextTierGaps for star driver toward VIP', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
      id: DRIVER_ID,
      tier: 'star',
      createdAt: THREE_MONTHS_AGO,
    })
    ;(driverTierService.getTierProgressMetrics as jest.Mock).mockResolvedValue(
      makeMetrics({
        ratedDeliveryCount: 150,
        rollingRating200: 4.8,
        completionRate: 0.92,
        tenureMonths: 4,
      }),
    )

    const result = await service.getTierProgress(USER_ID)

    expect(result.currentTier).toBe('star')
    expect(result.nextTierGaps!.ratingsNeededCount).toBe(50) // 200 - 150
    expect(result.nextTierGaps!.ratingGap).toBeCloseTo(0.1)  // 4.9 - 4.8
    expect(result.nextTierGaps!.completionRateGap).toBeCloseTo(0.03) // 0.95 - 0.92
    expect(result.nextTierGaps!.tenureMonthsGap).toBe(0) // 3 - 4 = negative, clamped to 0
  })

  it('returns nextTierGaps null for VIP driver (top tier)', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
      id: DRIVER_ID,
      tier: 'vip',
      createdAt: THREE_MONTHS_AGO,
    })
    ;(driverTierService.getTierProgressMetrics as jest.Mock).mockResolvedValue(
      makeMetrics({ ratedDeliveryCount: 250, rollingRating50: 4.95, rollingRating200: 4.92 }),
    )

    const result = await service.getTierProgress(USER_ID)

    expect(result.currentTier).toBe('vip')
    expect(result.nextTierGaps).toBeNull()
  })

  it('includes current metrics in response', async () => {
    ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
      id: DRIVER_ID,
      tier: 'star',
      createdAt: THREE_MONTHS_AGO,
    })
    const metrics = makeMetrics({
      rollingRating50: 4.85,
      rollingRating200: 4.91,
      ratedDeliveryCount: 205,
      completionRate: 0.97,
      tenureMonths: 5,
    })
    ;(driverTierService.getTierProgressMetrics as jest.Mock).mockResolvedValue(metrics)

    const result = await service.getTierProgress(USER_ID)

    expect(result.rollingRating50).toBe(4.85)
    expect(result.rollingRating200).toBe(4.91)
    expect(result.ratedDeliveryCount).toBe(205)
    expect(result.completionRate).toBe(0.97)
    expect(result.tenureMonths).toBe(5)
  })
})
