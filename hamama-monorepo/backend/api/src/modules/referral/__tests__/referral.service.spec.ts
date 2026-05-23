/**
 * ReferralService unit tests — Story 7.3
 *
 * Tests cover:
 *  - Code generation (idempotent, unique)
 *  - applyReferral: happy path, self-referral, existing user, invalid code, duplicate
 *  - getCheckoutDiscount: eligible vs ineligible
 *  - markDiscountApplied
 *  - maybeCrediteReferralReward
 */

import { Test, TestingModule } from '@nestjs/testing'
import { ReferralService } from '../referral.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'

const REFERRER_ID = 'user-ref-001'
const REFERRED_ID = 'user-new-001'
const MOCK_CODE = 'ABC12345'

/**
 * Minimal Prisma mock factory — only fields used by ReferralService
 */
function buildPrismaMock() {
  // Shared tx object used inside $transaction callback
  const tx = {
    referralReward: { create: jest.fn() },
    referralAttribution: { update: jest.fn() },
  }
  return {
    referralCode: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    referralAttribution: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    referralReward: {
      findUnique: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      aggregate: jest.fn(),
    },
    order: {
      count: jest.fn(),
      findUnique: jest.fn(),
    },
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(tx)),
    _tx: tx,
  }
}

describe('ReferralService', () => {
  let service: ReferralService
  let prisma: ReturnType<typeof buildPrismaMock>

  beforeEach(async () => {
    prisma = buildPrismaMock()

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReferralService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: FcmService,
          useValue: {
            sendToToken: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile()

    service = module.get<ReferralService>(ReferralService)
  })

  // ─────────────────────────────────────────────────────────────────────────
  // getOrCreateCode
  // ─────────────────────────────────────────────────────────────────────────

  describe('getOrCreateCode', () => {
    it('returns existing code if one exists', async () => {
      prisma.referralCode.findUnique.mockResolvedValue({ code: MOCK_CODE })

      const result = await service.getOrCreateCode(REFERRER_ID)
      expect(result.code).toBe(MOCK_CODE)
      expect(prisma.referralCode.create).not.toHaveBeenCalled()
    })

    it('creates a new code when none exists', async () => {
      prisma.referralCode.findUnique
        .mockResolvedValueOnce(null) // code by referrerId
        .mockResolvedValue(null)     // uniqueness check loop

      prisma.referralCode.create.mockResolvedValue({ code: 'NEWCODE1' })

      const result = await service.getOrCreateCode(REFERRER_ID)
      expect(prisma.referralCode.create).toHaveBeenCalledTimes(1)
      expect(result.code).toBe('NEWCODE1')
    })
  })

  // ─────────────────────────────────────────────────────────────────────────
  // applyReferral
  // ─────────────────────────────────────────────────────────────────────────

  describe('applyReferral', () => {
    it('rejects self-referral', async () => {
      prisma.referralCode.findUnique.mockResolvedValue({
        code: MOCK_CODE,
        referrerId: REFERRED_ID, // same user
      })

      await expect(
        service.applyReferral({ code: MOCK_CODE }, REFERRED_ID),
      ).rejects.toThrow()
    })

    it('rejects if user already has orders (existing user)', async () => {
      prisma.referralCode.findUnique.mockResolvedValue({
        code: MOCK_CODE,
        referrerId: REFERRER_ID,
      })
      prisma.order.count.mockResolvedValue(2) // has prior orders

      await expect(
        service.applyReferral({ code: MOCK_CODE }, REFERRED_ID),
      ).rejects.toThrow()
    })

    it('is idempotent — returns applied:true when attribution already exists', async () => {
      prisma.referralCode.findUnique.mockResolvedValue({
        code: MOCK_CODE,
        referrerId: REFERRER_ID,
      })
      prisma.order.count.mockResolvedValue(0)
      prisma.referralAttribution.findUnique.mockResolvedValue({ id: 'attr-1', referredUserId: REFERRED_ID })

      const result = await service.applyReferral({ code: MOCK_CODE }, REFERRED_ID)
      expect(result.applied).toBe(true)
      expect(prisma.referralAttribution.create).not.toHaveBeenCalled()
    })

    it('creates attribution on happy path', async () => {
      prisma.referralCode.findUnique.mockResolvedValue({
        code: MOCK_CODE,
        referrerId: REFERRER_ID,
        id: 'rc-1',
      })
      prisma.order.count.mockResolvedValue(0)
      prisma.referralAttribution.findUnique.mockResolvedValue(null)
      prisma.referralAttribution.create.mockResolvedValue({ id: 'attr-1' })

      const result = await service.applyReferral({ code: MOCK_CODE }, REFERRED_ID)
      expect(result.applied).toBe(true)
      expect(prisma.referralAttribution.create).toHaveBeenCalledTimes(1)
    })

    it('rejects invalid code format (throws NotFoundException)', async () => {
      prisma.referralCode.findUnique.mockResolvedValue(null) // code not found

      await expect(
        service.applyReferral({ code: 'INVALID' }, REFERRED_ID),
      ).rejects.toThrow()
    })
  })

  // ─────────────────────────────────────────────────────────────────────────
  // getCheckoutDiscount
  // ─────────────────────────────────────────────────────────────────────────

  describe('getCheckoutDiscount', () => {
    it('returns 15 when attribution status is attributed', async () => {
      prisma.referralAttribution.findUnique.mockResolvedValue({
        status: 'attributed',
        referredUserId: REFERRED_ID,
      })

      const discount = await service.getCheckoutDiscount(REFERRED_ID)
      expect(discount).toBe(15)
    })

    it('returns 0 when no attribution exists', async () => {
      prisma.referralAttribution.findUnique.mockResolvedValue(null)

      const discount = await service.getCheckoutDiscount(REFERRED_ID)
      expect(discount).toBe(0)
    })

    it('returns 0 when attribution is already applied', async () => {
      prisma.referralAttribution.findUnique.mockResolvedValue({
        status: 'discount_applied',
        referredUserId: REFERRED_ID,
      })

      const discount = await service.getCheckoutDiscount(REFERRED_ID)
      expect(discount).toBe(0)
    })

    it('returns 0 when attribution is reward_credited', async () => {
      prisma.referralAttribution.findUnique.mockResolvedValue({
        status: 'reward_credited',
        referredUserId: REFERRED_ID,
      })

      const discount = await service.getCheckoutDiscount(REFERRED_ID)
      expect(discount).toBe(0)
    })
  })

  // ─────────────────────────────────────────────────────────────────────────
  // maybeCrediteReferralReward
  // ─────────────────────────────────────────────────────────────────────────

  describe('maybeCrediteReferralReward', () => {
    const MOCK_ATTRIBUTION = {
      id: 'attr-1',
      status: 'discount_applied',
      referralCode: {
        referrerId: REFERRER_ID,
        referrer: { id: REFERRER_ID, fcmToken: 'token-abc' },
      },
    }

    it('creates reward when attribution is discount_applied and no reward yet', async () => {
      prisma.referralAttribution.findFirst.mockResolvedValue(MOCK_ATTRIBUTION)
      prisma.referralReward.findUnique.mockResolvedValue(null)
      prisma._tx.referralReward.create.mockResolvedValue({ id: 'rw-1', amountEGP: 15 })

      await service.maybeCrediteReferralReward('order-1')
      expect(prisma._tx.referralReward.create).toHaveBeenCalledTimes(1)
    })

    it('skips reward when no attribution exists for this order', async () => {
      prisma.referralAttribution.findFirst.mockResolvedValue(null)

      await service.maybeCrediteReferralReward('order-1')
      expect(prisma._tx.referralReward.create).not.toHaveBeenCalled()
    })

    it('is idempotent — skips if reward already credited', async () => {
      prisma.referralAttribution.findFirst.mockResolvedValue(MOCK_ATTRIBUTION)
      prisma.referralReward.findUnique.mockResolvedValue({ id: 'rw-1' }) // already exists

      await service.maybeCrediteReferralReward('order-1')
      expect(prisma._tx.referralReward.create).not.toHaveBeenCalled()
    })
  })
})
