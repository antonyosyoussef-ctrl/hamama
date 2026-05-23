/**
 * DriverGamificationService Unit Tests — Story 14-2: Driver Earnings Gamification
 *
 * Tests:
 * - evaluateChallenges: increments delivery_count; marks completed at targetValue
 * - evaluateChallenges: on_time_streak increments when delivered within ON_TIME_THRESHOLD
 * - calculatePendingBonus: sums uncredited completed challenges
 * - markBonusCredited: sets bonusCredited=true for driver
 * - getDriverChallenges: auto-creates progress rows for active challenges
 */
import { Test, TestingModule } from '@nestjs/testing'
import {
  DriverGamificationService,
  ON_TIME_THRESHOLD_MINUTES,
} from '../driver-gamification.service'
import { PrismaService } from '../../../prisma/prisma.service'

const DRIVER_ID = 'driver-uuid-1'
const CHALLENGE_ID_1 = 'chal-uuid-1'
const CHALLENGE_ID_2 = 'chal-uuid-2'
const ORDER_ID = 'order-uuid-1'

function makeChallenge(overrides: object = {}) {
  return {
    id: CHALLENGE_ID_1,
    titleAr: 'التوصيل × 5',
    descriptionAr: 'وصّل 5 أوردرات في اليوم',
    period: 'daily',
    type: 'delivery_count',
    targetValue: 5,
    bonusEgp: 10,
    cityId: null,
    isActive: true,
    createdAt: new Date(),
    ...overrides,
  }
}

function makeProgress(overrides: object = {}) {
  return {
    id: 'prog-uuid-1',
    driverId: DRIVER_ID,
    challengeId: CHALLENGE_ID_1,
    currentValue: 0,
    completed: false,
    bonusCredited: false,
    periodStart: new Date(),
    periodEnd: new Date(Date.now() + 86400000),
    createdAt: new Date(),
    updatedAt: new Date(),
    challenge: makeChallenge(),
    ...overrides,
  }
}

describe('DriverGamificationService', () => {
  let service: DriverGamificationService
  let prisma: jest.Mocked<PrismaService>

  beforeEach(async () => {
    const mockPrisma = {
      driverChallengeDefinition: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      driverChallengeProgress: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        upsert: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        aggregate: jest.fn(),
      },
      driver: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      order: {
        findUnique: jest.fn(),
      },
      orderRating: {
        findMany: jest.fn(),
      },
      $queryRaw: jest.fn(),
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DriverGamificationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile()

    service = module.get(DriverGamificationService)
    prisma = module.get(PrismaService) as jest.Mocked<PrismaService>
  })

  // ── getDriverChallenges ────────────────────────────────────────────────────

  describe('getDriverChallenges', () => {
    it('returns daily and weekly challenge progress with pendingBonusEgp', async () => {
      const dailyChallenge = makeChallenge({ period: 'daily', type: 'delivery_count' })
      const weeklyChallenge = makeChallenge({ id: CHALLENGE_ID_2, period: 'weekly', type: 'on_time_streak' })

      ;(prisma.driver.findUniqueOrThrow as jest.Mock).mockResolvedValue({
        neighborhoodId: null,
        neighborhood: null,
      })
      ;(prisma.driverChallengeDefinition.findMany as jest.Mock).mockResolvedValue([
        dailyChallenge,
        weeklyChallenge,
      ])
      ;(prisma.driverChallengeProgress.upsert as jest.Mock).mockResolvedValue({
        id: 'prog-id',
        driverId: DRIVER_ID,
        challengeId: CHALLENGE_ID_1,
        currentValue: 0,
        completed: false,
        bonusCredited: false,
        periodStart: new Date(),
        periodEnd: new Date(Date.now() + 86400000),
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      ;(prisma.driverChallengeProgress.findMany as jest.Mock).mockResolvedValue([
        {
          challengeId: CHALLENGE_ID_1,
          currentValue: 0,
          completed: false,
          bonusCredited: false,
          periodStart: new Date(),
          periodEnd: new Date(Date.now() + 86400000),
          challenge: dailyChallenge,
        },
        {
          challengeId: CHALLENGE_ID_2,
          currentValue: 0,
          completed: false,
          bonusCredited: false,
          periodStart: new Date(),
          periodEnd: new Date(Date.now() + 7 * 86400000),
          challenge: weeklyChallenge,
        },
      ])

      const result = await service.getDriverChallenges(DRIVER_ID)

      expect(result.daily).toHaveLength(1)
      expect(result.weekly).toHaveLength(1)
      expect(result.pendingBonusEgp).toBe(0)
    })
  })

  // ── evaluateChallenges ─────────────────────────────────────────────────────

  describe('evaluateChallenges', () => {
    function setupEvaluateBaseCase(challenge: ReturnType<typeof makeChallenge>, progressOverrides: object = {}) {
      ;(prisma.driver.findUnique as jest.Mock).mockResolvedValue({
        neighborhoodId: null,
        neighborhood: null,
      })
      ;(prisma.driverChallengeDefinition.findMany as jest.Mock).mockResolvedValue([challenge])
      ;(prisma.driverChallengeProgress.upsert as jest.Mock).mockResolvedValue(makeProgress({ challenge, ...progressOverrides }))
      ;(prisma.driverChallengeProgress.findUnique as jest.Mock).mockResolvedValue(
        makeProgress({ challenge, ...progressOverrides }),
      )
      ;(prisma.orderRating.findMany as jest.Mock).mockResolvedValue([])
    }

    it('increments delivery_count challenge and marks completed at targetValue', async () => {
      const challenge = makeChallenge({ targetValue: 3 })
      setupEvaluateBaseCase(challenge, { currentValue: 2 })

      const acceptedAt = new Date()
      const deliveredAt = new Date(acceptedAt.getTime() + 20 * 60 * 1000) // 20 min — on time

      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({ acceptedAt, deliveredAt })
      ;(prisma.driverChallengeProgress.update as jest.Mock).mockResolvedValue({})

      await service.evaluateChallenges(DRIVER_ID, ORDER_ID)

      const updateCall = (prisma.driverChallengeProgress.update as jest.Mock).mock.calls[0][0]
      expect(updateCall.data.currentValue).toBe(3)
      expect(updateCall.data.completed).toBe(true)
    })

    it('does NOT mark completed when incremented value < targetValue', async () => {
      const challenge = makeChallenge({ targetValue: 5 })
      setupEvaluateBaseCase(challenge, { currentValue: 1 })

      const acceptedAt = new Date()
      const deliveredAt = new Date(acceptedAt.getTime() + 10 * 60 * 1000)

      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({ acceptedAt, deliveredAt })
      ;(prisma.driverChallengeProgress.update as jest.Mock).mockResolvedValue({})

      await service.evaluateChallenges(DRIVER_ID, ORDER_ID)

      const updateCall = (prisma.driverChallengeProgress.update as jest.Mock).mock.calls[0][0]
      expect(updateCall.data.completed).toBe(false)
    })

    it('skips on_time_streak when delivery took longer than ON_TIME_THRESHOLD_MINUTES', async () => {
      const challenge = makeChallenge({ type: 'on_time_streak', targetValue: 3 })
      setupEvaluateBaseCase(challenge, { currentValue: 1 })

      const acceptedAt = new Date()
      const deliveredAt = new Date(
        acceptedAt.getTime() + (ON_TIME_THRESHOLD_MINUTES + 10) * 60 * 1000,
      )

      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({ acceptedAt, deliveredAt })

      await service.evaluateChallenges(DRIVER_ID, ORDER_ID)

      // update should NOT be called because on_time check fails (increment=0)
      expect(prisma.driverChallengeProgress.update).not.toHaveBeenCalled()
    })
  })

  // ── calculatePendingBonus ──────────────────────────────────────────────────

  describe('calculatePendingBonus', () => {
    it('returns sum of bonusEgp for completed + uncredited progress rows', async () => {
      ;(prisma.driverChallengeProgress.findMany as jest.Mock).mockResolvedValue([
        { challenge: { bonusEgp: 10 } },
        { challenge: { bonusEgp: 15.5 } },
      ])

      const result = await service.calculatePendingBonus(DRIVER_ID)
      expect(result).toBe(25.5)
    })

    it('returns 0 when no completed uncredited rows exist', async () => {
      ;(prisma.driverChallengeProgress.findMany as jest.Mock).mockResolvedValue([])

      const result = await service.calculatePendingBonus(DRIVER_ID)
      expect(result).toBe(0)
    })
  })

  // ── markBonusCredited ──────────────────────────────────────────────────────

  describe('markBonusCredited', () => {
    it('calls updateMany with bonusCredited=true for completed uncredited rows', async () => {
      const mockTx = {
        driverChallengeProgress: {
          updateMany: jest.fn().mockResolvedValue({ count: 2 }),
        },
      }

      await service.markBonusCredited(DRIVER_ID, mockTx as any)

      expect(mockTx.driverChallengeProgress.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { driverId: DRIVER_ID, completed: true, bonusCredited: false },
          data: expect.objectContaining({ bonusCredited: true }),
        }),
      )
    })
  })
})
