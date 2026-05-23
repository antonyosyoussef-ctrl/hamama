/**
 * Unit Tests — MerchantSubscriptionService (Story 8.2)
 *
 * Covers:
 *   AC1 — getMerchantSubscription: returns current tier with daysRemaining
 *   AC2 — getMerchantSubscription: returns tiers comparison table (3 tiers)
 *   AC3 — getMerchantSubscription: canUpgrade=true for trial/basic, false for premium
 *   AC4 — initiateUpgrade: calls Paymob and returns paymentToken + subscriptionRef
 *   AC4 — initiateUpgrade: throws ALREADY_PREMIUM when premium+active
 *   AC4 — handleUpgradeWebhook: upgrades merchant to premium on success=true
 *   AC4 — handleUpgradeWebhook: no state change on success=false
 *   AC4 — handleUpgradeWebhook: ignores webhook with non-sub_ merchant_order_id
 *   AC5 — adminUpdateTier: updates tier and writes audit log
 *   AC5 — adminUpdateTier: throws NotFoundException for unknown merchant
 *   Edge — resolveMerchant throws NotFoundException when merchant not found
 *   Edge — handleUpgradeWebhook: invalid HMAC → no state change
 */

import { BadRequestException, NotFoundException } from '@nestjs/common'
import { MerchantSubscriptionService, TIER_DETAILS } from '../merchant-subscription.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { PaymobService } from '../../payments/paymob.service'

// ─── Mocks ─────────────────────────────────────────────────────────────────────

jest.mock('../../payments/utils/hmac-validator', () => ({
  validatePaymobHmac: jest.fn(() => true),
}))

import { validatePaymobHmac } from '../../payments/utils/hmac-validator'
const mockValidateHmac = validatePaymobHmac as jest.Mock

// ─── Constants ─────────────────────────────────────────────────────────────────

const USER_UID = 'firebase-uid-merchant-001'
const MERCHANT_ID = '123e4567-e89b-12d3-a456-426614174000'
const ADMIN_UID = 'admin-firebase-uid-001'
const NOW = new Date('2026-04-27T10:00:00Z')

// ─── Mock Prisma ───────────────────────────────────────────────────────────────

const mockMerchantFindFirst = jest.fn()
const mockMerchantFindUnique = jest.fn()
const mockMerchantUpdate = jest.fn()
const mockAuditLogCreate = jest.fn()
const mockTransaction = jest.fn()

const mockPrisma = {
  merchant: {
    findFirst: mockMerchantFindFirst,
    findUnique: mockMerchantFindUnique,
    update: mockMerchantUpdate,
  },
  merchantSubscriptionAuditLog: {
    create: mockAuditLogCreate,
  },
  $transaction: mockTransaction,
} as unknown as PrismaService

// ─── Mock PaymobService ────────────────────────────────────────────────────────

const mockAuthenticate = jest.fn().mockResolvedValue('paymob-auth-token')
const mockRegisterOrder = jest.fn().mockResolvedValue(99001)
const mockRequestPaymentKey = jest.fn().mockResolvedValue('paymob-payment-key-xyz')

const mockPaymob = {
  authenticate: mockAuthenticate,
  registerOrder: mockRegisterOrder,
  requestPaymentKey: mockRequestPaymentKey,
} as unknown as PaymobService

// ─── Helpers ───────────────────────────────────────────────────────────────────

function makeMerchant(overrides: Partial<{
  id: string
  subscriptionTier: string
  subscriptionStatus: string
  trialStartedAt: Date
  subscriptionExpiresAt: Date | null
}> = {}) {
  return {
    id: MERCHANT_ID,
    subscriptionTier: 'trial',
    subscriptionStatus: 'active',
    trialStartedAt: NOW,
    subscriptionExpiresAt: null,
    ...overrides,
  }
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe('MerchantSubscriptionService', () => {
  let service: MerchantSubscriptionService

  beforeEach(() => {
    jest.clearAllMocks()
    mockValidateHmac.mockReturnValue(true)
    service = new MerchantSubscriptionService(mockPrisma, mockPaymob)
    mockMerchantFindFirst.mockResolvedValue(makeMerchant())
  })

  // ─── resolveMerchant ──────────────────────────────────────────────────────

  describe('getMerchantSubscription — resolution', () => {
    it('throws NotFoundException when merchant not found', async () => {
      mockMerchantFindFirst.mockResolvedValue(null)
      await expect(service.getMerchantSubscription(USER_UID)).rejects.toBeInstanceOf(
        NotFoundException,
      )
    })
  })

  // ─── getMerchantSubscription ──────────────────────────────────────────────

  describe('getMerchantSubscription', () => {
    it('AC1: returns currentTier, status, and daysRemaining for trial merchant', async () => {
      const result = await service.getMerchantSubscription(USER_UID)

      expect(result.merchantId).toBe(MERCHANT_ID)
      expect(result.currentTier).toBe('trial')
      expect(result.status).toBe('active')
      // daysRemaining for trial started at NOW — within 0–7
      expect(result.daysRemaining).toBeGreaterThanOrEqual(0)
      expect(result.daysRemaining).toBeLessThanOrEqual(7)
    })

    it('AC2: returns tiers comparison table with 3 tiers', async () => {
      const result = await service.getMerchantSubscription(USER_UID)

      expect(result.tiers).toHaveLength(3)
      const tierNames = result.tiers.map((t) => t.tier)
      expect(tierNames).toContain('trial')
      expect(tierNames).toContain('basic')
      expect(tierNames).toContain('premium')

      // Verify commission rates are correctly ordered (trial > basic > premium)
      const trial = result.tiers.find((t) => t.tier === 'trial')!
      const basic = result.tiers.find((t) => t.tier === 'basic')!
      const premium = result.tiers.find((t) => t.tier === 'premium')!
      expect(trial.commissionRatePct).toBeGreaterThan(basic.commissionRatePct)
      expect(basic.commissionRatePct).toBeGreaterThan(premium.commissionRatePct)

      // Premium has unlimited products
      expect(premium.productLimit).toBeNull()
      // Premium has priority listing
      expect(premium.priorityListing).toBe(true)
    })

    it('AC3: canUpgrade=true for trial merchant', async () => {
      const result = await service.getMerchantSubscription(USER_UID)
      expect(result.canUpgrade).toBe(true)
    })

    it('AC3: canUpgrade=true for basic merchant', async () => {
      mockMerchantFindFirst.mockResolvedValue(makeMerchant({ subscriptionTier: 'basic' }))
      const result = await service.getMerchantSubscription(USER_UID)
      expect(result.canUpgrade).toBe(true)
    })

    it('AC3: canUpgrade=false for premium merchant', async () => {
      mockMerchantFindFirst.mockResolvedValue(
        makeMerchant({
          subscriptionTier: 'premium',
          subscriptionStatus: 'active',
          subscriptionExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        }),
      )
      const result = await service.getMerchantSubscription(USER_UID)
      expect(result.canUpgrade).toBe(false)
    })

    it('returns trialStartedAt as ISO string', async () => {
      const result = await service.getMerchantSubscription(USER_UID)
      expect(result.trialStartedAt).toBe(NOW.toISOString())
    })

    it('daysRemaining is 0 when trial is expired', async () => {
      const expiredTrialStart = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) // 8 days ago
      mockMerchantFindFirst.mockResolvedValue(
        makeMerchant({ subscriptionTier: 'trial', trialStartedAt: expiredTrialStart }),
      )
      const result = await service.getMerchantSubscription(USER_UID)
      expect(result.daysRemaining).toBe(0)
    })

    it('daysRemaining is null for basic merchant with no expiry', async () => {
      mockMerchantFindFirst.mockResolvedValue(
        makeMerchant({ subscriptionTier: 'basic', subscriptionExpiresAt: null }),
      )
      const result = await service.getMerchantSubscription(USER_UID)
      expect(result.daysRemaining).toBeNull()
    })
  })

  // ─── initiateUpgrade ─────────────────────────────────────────────────────

  describe('initiateUpgrade', () => {
    it('AC4: calls Paymob and returns paymentToken and subscriptionRef', async () => {
      const result = await service.initiateUpgrade(USER_UID)

      expect(mockAuthenticate).toHaveBeenCalledTimes(1)
      expect(mockRegisterOrder).toHaveBeenCalledWith(
        'paymob-auth-token',
        expect.any(Number), // amountCents
        expect.stringMatching(/^sub_/), // subscriptionRef
      )
      expect(mockRequestPaymentKey).toHaveBeenCalledTimes(1)

      expect(result.paymentToken).toBe('paymob-payment-key-xyz')
      expect(result.subscriptionRef).toMatch(/^sub_/)
      expect(result.redirectUrl).toBeNull()
    })

    it('AC4: throws ALREADY_PREMIUM when merchant already has active premium', async () => {
      mockMerchantFindFirst.mockResolvedValue(
        makeMerchant({ subscriptionTier: 'premium', subscriptionStatus: 'active' }),
      )
      await expect(service.initiateUpgrade(USER_UID)).rejects.toBeInstanceOf(
        BadRequestException,
      )
    })

    it('throws NotFoundException when merchant is not found', async () => {
      mockMerchantFindFirst.mockResolvedValue(null)
      await expect(service.initiateUpgrade(USER_UID)).rejects.toBeInstanceOf(
        NotFoundException,
      )
    })
  })

  // ─── handleUpgradeWebhook ─────────────────────────────────────────────────

  describe('handleUpgradeWebhook', () => {
    const makeWebhookBody = (overrides: Record<string, unknown> = {}) => ({
      obj: {
        success: true,
        pending: false,
        merchant_order_id: `sub_${MERCHANT_ID}_1714200000000`,
        ...overrides,
      },
    })

    beforeEach(() => {
      mockTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<void>) => {
        await fn({
          merchant: {
            findUnique: jest.fn().mockResolvedValue({ id: MERCHANT_ID, subscriptionTier: 'trial' }),
            update: jest.fn(),
          },
          merchantSubscriptionAuditLog: {
            create: jest.fn(),
          },
        })
      })
    })

    it('AC4: upgrades merchant to premium on success=true', async () => {
      const body = makeWebhookBody()
      await expect(service.handleUpgradeWebhook(body, 'valid-hmac')).resolves.toBeUndefined()
      expect(mockTransaction).toHaveBeenCalledTimes(1)
    })

    it('AC4: does not call $transaction on success=false', async () => {
      const body = makeWebhookBody({ success: false })
      await service.handleUpgradeWebhook(body, 'valid-hmac')
      expect(mockTransaction).not.toHaveBeenCalled()
    })

    it('AC4: ignores non-sub_ merchant_order_id', async () => {
      const body = makeWebhookBody({ merchant_order_id: `ord_regular_123`, success: true })
      await service.handleUpgradeWebhook(body, 'valid-hmac')
      expect(mockTransaction).not.toHaveBeenCalled()
    })

    it('AC4: does nothing on invalid HMAC', async () => {
      mockValidateHmac.mockReturnValue(false)
      await service.handleUpgradeWebhook(makeWebhookBody(), 'bad-hmac')
      expect(mockTransaction).not.toHaveBeenCalled()
    })

    it('AC4: does not act on pending=true webhook', async () => {
      const body = makeWebhookBody({ success: true, pending: true })
      await service.handleUpgradeWebhook(body, 'valid-hmac')
      expect(mockTransaction).not.toHaveBeenCalled()
    })
  })

  // ─── adminUpdateTier ──────────────────────────────────────────────────────

  describe('adminUpdateTier', () => {
    beforeEach(() => {
      mockMerchantFindUnique.mockResolvedValue({
        id: MERCHANT_ID,
        subscriptionTier: 'trial',
      })
      mockTransaction.mockImplementation(async (fn: (tx: unknown) => Promise<void>) => {
        await fn({
          merchant: { update: jest.fn() },
          merchantSubscriptionAuditLog: { create: jest.fn() },
        })
      })
    })

    it('AC5: updates tier and calls $transaction for audit log', async () => {
      await service.adminUpdateTier(MERCHANT_ID, 'premium', ADMIN_UID)
      expect(mockMerchantFindUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: MERCHANT_ID } }),
      )
      expect(mockTransaction).toHaveBeenCalledTimes(1)
    })

    it('AC5: throws NotFoundException for unknown merchant', async () => {
      mockMerchantFindUnique.mockResolvedValue(null)
      await expect(
        service.adminUpdateTier(MERCHANT_ID, 'premium', ADMIN_UID),
      ).rejects.toBeInstanceOf(NotFoundException)
    })
  })

  // ─── TIER_DETAILS static config ───────────────────────────────────────────

  describe('TIER_DETAILS', () => {
    it('exports 3 tier entries in correct order', () => {
      expect(TIER_DETAILS).toHaveLength(3)
      expect(TIER_DETAILS[0].tier).toBe('trial')
      expect(TIER_DETAILS[1].tier).toBe('basic')
      expect(TIER_DETAILS[2].tier).toBe('premium')
    })

    it('premium tier has null productLimit (unlimited)', () => {
      const premium = TIER_DETAILS.find((t) => t.tier === 'premium')!
      expect(premium.productLimit).toBeNull()
    })
  })

  // ─── Story 8.4 — getMerchantSubscription expiry/warning fields ────────────

  describe('getMerchantSubscription — Story 8.4 gate fields', () => {
    it('8.4 AC1: trialWarningState=yellow when 3 days remain', async () => {
      const trialStart = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000) // started 4d ago
      mockMerchantFindFirst.mockResolvedValue(
        makeMerchant({ subscriptionTier: 'trial', trialStartedAt: trialStart }),
      )
      const result = await service.getMerchantSubscription(USER_UID)
      expect(result.trialWarningState).toBe('yellow')
      expect(result.isExpired).toBe(false)
      expect(result.gateReason).toBeNull()
    })

    it('8.4 AC1: trialWarningState=yellow when 2 days remain', async () => {
      const trialStart = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) // started 5d ago
      mockMerchantFindFirst.mockResolvedValue(
        makeMerchant({ subscriptionTier: 'trial', trialStartedAt: trialStart }),
      )
      const result = await service.getMerchantSubscription(USER_UID)
      expect(result.trialWarningState).toBe('yellow')
      expect(result.isExpired).toBe(false)
    })

    it('8.4 AC2: trialWarningState=red when 1 day remains', async () => {
      const trialStart = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000) // started 6d ago
      mockMerchantFindFirst.mockResolvedValue(
        makeMerchant({ subscriptionTier: 'trial', trialStartedAt: trialStart }),
      )
      const result = await service.getMerchantSubscription(USER_UID)
      expect(result.trialWarningState).toBe('red')
      expect(result.isExpired).toBe(false)
    })

    it('8.4 AC3: isExpired=true and gateReason=trial_expired when trial elapsed', async () => {
      const trialStart = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) // started 8d ago
      mockMerchantFindFirst.mockResolvedValue(
        makeMerchant({ subscriptionTier: 'trial', trialStartedAt: trialStart }),
      )
      const result = await service.getMerchantSubscription(USER_UID)
      expect(result.isExpired).toBe(true)
      expect(result.gateReason).toBe('trial_expired')
      expect(result.trialWarningState).toBe('none') // expired — banner is replaced by paywall
    })

    it('8.4 AC3: isExpired=true and gateReason=subscription_expired when status=expired', async () => {
      mockMerchantFindFirst.mockResolvedValue(
        makeMerchant({
          subscriptionTier: 'basic',
          subscriptionStatus: 'expired',
        }),
      )
      const result = await service.getMerchantSubscription(USER_UID)
      expect(result.isExpired).toBe(true)
      expect(result.gateReason).toBe('subscription_expired')
    })

    it('8.4 AC5: isExpired=false for active premium subscription', async () => {
      mockMerchantFindFirst.mockResolvedValue(
        makeMerchant({
          subscriptionTier: 'premium',
          subscriptionStatus: 'active',
          subscriptionExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        }),
      )
      const result = await service.getMerchantSubscription(USER_UID)
      expect(result.isExpired).toBe(false)
      expect(result.gateReason).toBeNull()
      expect(result.trialWarningState).toBe('none')
    })

    it('8.4: trialWarningState=none for basic merchant (no expiry)', async () => {
      mockMerchantFindFirst.mockResolvedValue(
        makeMerchant({ subscriptionTier: 'basic', subscriptionExpiresAt: null }),
      )
      const result = await service.getMerchantSubscription(USER_UID)
      expect(result.trialWarningState).toBe('none')
      expect(result.isExpired).toBe(false)
    })
  })

  // ─── Story 8.4 — checkSubscriptionAccess ─────────────────────────────────

  describe('checkSubscriptionAccess — Story 8.4', () => {
    const mockFindFirst = jest.fn()
    let accessService: MerchantSubscriptionService

    beforeEach(() => {
      const prismaWithFindFirst = {
        ...mockPrisma,
        merchant: { ...mockPrisma.merchant, findFirst: mockFindFirst },
      } as unknown as PrismaService
      accessService = new MerchantSubscriptionService(prismaWithFindFirst, mockPaymob)
    })

    it('8.4 AC3: does not throw for active trial merchant', async () => {
      mockFindFirst.mockResolvedValue({
        subscriptionTier: 'trial',
        subscriptionStatus: 'active',
        trialStartedAt: new Date(), // just started
      })
      await expect(accessService.checkSubscriptionAccess(USER_UID)).resolves.toBeUndefined()
    })

    it('8.4 AC3: throws ForbiddenException SUBSCRIPTION_REQUIRED when trial expired', async () => {
      const expiredStart = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000)
      mockFindFirst.mockResolvedValue({
        subscriptionTier: 'trial',
        subscriptionStatus: 'active',
        trialStartedAt: expiredStart,
      })
      await expect(accessService.checkSubscriptionAccess(USER_UID)).rejects.toMatchObject({
        response: { code: 'SUBSCRIPTION_REQUIRED' },
      })
    })

    it('8.4 AC3: throws ForbiddenException when subscriptionStatus=expired', async () => {
      mockFindFirst.mockResolvedValue({
        subscriptionTier: 'basic',
        subscriptionStatus: 'expired',
        trialStartedAt: new Date(),
      })
      await expect(accessService.checkSubscriptionAccess(USER_UID)).rejects.toMatchObject({
        response: { code: 'SUBSCRIPTION_REQUIRED' },
      })
    })

    it('8.4 AC5: does not throw for active premium subscription', async () => {
      mockFindFirst.mockResolvedValue({
        subscriptionTier: 'premium',
        subscriptionStatus: 'active',
        trialStartedAt: new Date(),
      })
      await expect(accessService.checkSubscriptionAccess(USER_UID)).resolves.toBeUndefined()
    })

    it('8.4: returns gracefully when merchant not found (guard handles it)', async () => {
      mockFindFirst.mockResolvedValue(null)
      await expect(accessService.checkSubscriptionAccess(USER_UID)).resolves.toBeUndefined()
    })
  })
})
