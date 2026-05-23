/**
 * Driver Challenges Admin E2E-style unit tests — Story 14-2
 *
 * Tests:
 * - listAdminChallenges: returns rows with activeProgressCount + completedCount
 * - deactivateChallenge: sets isActive=false
 */
import { Test, TestingModule } from '@nestjs/testing'
import { NotFoundException } from '@nestjs/common'
import { DriverGamificationService } from '../driver-gamification.service'
import { PrismaService } from '../../../prisma/prisma.service'

const CHALLENGE_ID = 'chal-uuid-1'

function makeDbChallenge(overrides: object = {}) {
  return {
    id: CHALLENGE_ID,
    titleAr: 'التوصيل × 5',
    descriptionAr: 'وصّل 5 أوردرات في اليوم',
    period: 'daily',
    type: 'delivery_count',
    targetValue: 5,
    bonusEgp: 10,
    cityId: null,
    isActive: true,
    createdAt: new Date(),
    _count: { progress: 0 },
    ...overrides,
  }
}

describe('DriverGamificationService — Admin (Story 14-2)', () => {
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
        upsert: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        aggregate: jest.fn(),
        count: jest.fn(),
      },
      driver: { findUnique: jest.fn() },
      order: { findUnique: jest.fn() },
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

  describe('listAdminChallenges', () => {
    it('returns challenge definitions with activeProgressCount and completedCount', async () => {
      const now = new Date()
      const dbRow = makeDbChallenge()

      ;(prisma.driverChallengeDefinition.findMany as jest.Mock).mockResolvedValue([dbRow])
      ;(prisma.driverChallengeProgress.count as jest.Mock)
        .mockResolvedValueOnce(3)   // activeProgressCount
        .mockResolvedValueOnce(12)  // completedCount

      const result = await service.listAdminChallenges()

      expect(result).toHaveLength(1)
      expect(result[0].activeProgressCount).toBe(3)
      expect(result[0].completedCount).toBe(12)
    })

    it('returns empty array when no challenges exist', async () => {
      ;(prisma.driverChallengeDefinition.findMany as jest.Mock).mockResolvedValue([])

      const result = await service.listAdminChallenges()
      expect(result).toEqual([])
    })
  })

  describe('deactivateChallenge', () => {
    it('sets isActive=false and returns updated challenge', async () => {
      const updated = makeDbChallenge({ isActive: false })
      ;(prisma.driverChallengeDefinition.update as jest.Mock).mockResolvedValue(updated)

      const result = await service.deactivateChallenge(CHALLENGE_ID)

      expect(prisma.driverChallengeDefinition.update).toHaveBeenCalledWith({
        where: { id: CHALLENGE_ID },
        data: { isActive: false },
      })
      expect(result.isActive).toBe(false)
    })

    it('throws when challenge id is not found (Prisma throws)', async () => {
      ;(prisma.driverChallengeDefinition.update as jest.Mock).mockRejectedValue(
        new Error('Record not found'),
      )

      await expect(service.deactivateChallenge('nonexistent')).rejects.toThrow()
    })
  })
})
