/**
 * Unit Tests — CustomerSubscriptionService (Story 11.1: Hamama Plus)
 *
 * Covers:
 *   AC1/AC2 — getSubscription: returns plan details, null when no subscription
 *   AC2     — getSubscription: returns active badge data (isActive, expiresAt)
 *   AC5     — initiateCheckout: calls Paymob and returns paymentToken
 *   AC5     — initiateCheckout: throws SUBSCRIPTION_ALREADY_ACTIVE when active
 *   AC5     — handleWebhook: activates subscription on success=true
 *   AC5     — handleWebhook: ignores webhook with success=false
 *   AC5     — handleWebhook: ignores invalid HMAC
 *   AC5     — handleWebhook: ignores unrecognised merchant_order_id format
 *   AC6     — getSubscription: returns expired status when expiresAt is past
 *   AC7     — cancelSubscription: sets autoRenew=false, subscription stays active
 *   AC7     — cancelSubscription: throws NO_ACTIVE_SUBSCRIPTION when not active
 *   Internal — getActiveSubscription: returns null when no record
 *   Internal — getActiveSubscription: returns null when expired
 *   Internal — getActiveSubscription: returns record when active
 *   Discount — delivery fee waiver + 10% subtotal discount (via OrdersService integration)
 */

import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common'
import { CustomerSubscriptionService } from '../customer-subscription.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { PaymobService } from '../../payments/paymob.service'
import { HAMAMA_PLUS_PLAN } from '@hamama/shared-types'

// ─── Mocks ─────────────────────────────────────────────────────────────────────

jest.mock('../../payments/utils/hmac-validator', () => ({
  validatePaymobHmac: jest.fn(() => true),
}))

import { validatePaymobHmac } from '../../payments/utils/hmac-validator'
const mockValidateHmac = validatePaymobHmac as jest.Mock

// ─── Constants ─────────────────────────────────────────────────────────────────

const USER_UID = 'firebase-uid-customer-001'
const USER_ID = '123e4567-e89b-12d3-a456-000000000001'
const USER_PHONE = '01012345678'

const NOW = new Date('2026-05-07T10:00:00Z')
const FUTURE = new Date('2026-06-06T10:00:00Z') // +30 days
const PAST = new Date('2026-04-07T10:00:00Z')   // -30 days (expired)

// ─── Mock Prisma ───────────────────────────────────────────────────────────────

const mockUserFindUnique = jest.fn()
const mockSubFindUnique = jest.fn()
const mockSubUpsert = jest.fn()
const mockSubUpdate = jest.fn()

const mockPrisma = {
  user: {
    findUnique: mockUserFindUnique,
  },
  customerSubscription: {
    findUnique: mockSubFindUnique,
    upsert: mockSubUpsert,
    update: mockSubUpdate,
  },
} as unknown as PrismaService

// ─── Mock PaymobService ────────────────────────────────────────────────────────

const mockAuthenticate = jest.fn().mockResolvedValue('paymob-auth-token')
const mockRegisterOrder = jest.fn().mockResolvedValue(88001)
const mockRequestPaymentKey = jest.fn().mockResolvedValue('paymob-payment-key-abc')

const mockPaymob = {
  authenticate: mockAuthenticate,
  registerOrder: mockRegisterOrder,
  requestPaymentKey: mockRequestPaymentKey,
} as unknown as PaymobService

// ─── Helpers ───────────────────────────────────────────────────────────────────

function makeUser() {
  return { id: USER_ID, phone: USER_PHONE }
}

function makeSub(overrides: Partial<{
  status: string
  startedAt: Date
  expiresAt: Date
  autoRenew: boolean
  paymobTxId: string | null
}> = {}) {
  return {
    id: 'sub-uuid-001',
    userId: USER_ID,
    status: 'active',
    startedAt: NOW,
    expiresAt: FUTURE,
    autoRenew: true,
    paymobTxId: 'paymob-tx-001',
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  }
}

function makeWebhookBody(merchantOrderId: string, success = true) {
  return {
    obj: {
      id: 'paymob-tx-999',
      success,
      amount_cents: 9900,
      order: {
        id: 12345,
        merchant_order_id: merchantOrderId,
      },
    },
  }
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe('CustomerSubscriptionService', () => {
  let service: CustomerSubscriptionService

  beforeEach(() => {
    jest.clearAllMocks()
    mockValidateHmac.mockReturnValue(true)
    mockUserFindUnique.mockResolvedValue(makeUser())
    mockSubFindUnique.mockResolvedValue(null)
    service = new CustomerSubscriptionService(mockPrisma, mockPaymob)
  })

  // ─── getSubscription ──────────────────────────────────────────────────────

  describe('getSubscription', () => {
    it('AC1: returns plan details with isActive=false when no subscription exists', async () => {
      const result = await service.getSubscription(USER_UID)

      expect(result.isActive).toBe(false)
      expect(result.status).toBeNull()
      expect(result.plan).toEqual(HAMAMA_PLUS_PLAN)
      expect(result.plan.priceEGP).toBe(99)
      expect(result.plan.deliveryFeeEGP).toBe(0)
      expect(result.plan.discountPct).toBe(10)
    })

    it('AC2: returns isActive=true and expiresAt when subscription is active', async () => {
      mockSubFindUnique.mockResolvedValue(makeSub())

      const result = await service.getSubscription(USER_UID)

      expect(result.isActive).toBe(true)
      expect(result.status).toBe('active')
      expect(result.expiresAt).toBe(FUTURE.toISOString())
      expect(result.autoRenew).toBe(true)
    })

    it('AC6: returns status=expired when expiresAt is in the past', async () => {
      mockSubFindUnique.mockResolvedValue(makeSub({ status: 'active', expiresAt: PAST }))

      const result = await service.getSubscription(USER_UID)

      expect(result.isActive).toBe(false)
      expect(result.status).toBe('expired')
    })

    it('returns status=cancelled for cancelled subscription', async () => {
      mockSubFindUnique.mockResolvedValue(makeSub({ status: 'cancelled', expiresAt: FUTURE }))

      const result = await service.getSubscription(USER_UID)

      expect(result.isActive).toBe(false)
      expect(result.status).toBe('cancelled')
    })

    it('throws NotFoundException when user not found', async () => {
      mockUserFindUnique.mockResolvedValue(null)

      await expect(service.getSubscription(USER_UID)).rejects.toBeInstanceOf(NotFoundException)
    })
  })

  // ─── initiateCheckout ─────────────────────────────────────────────────────

  describe('initiateCheckout', () => {
    it('AC5: calls Paymob 3-step flow and returns paymentToken', async () => {
      const result = await service.initiateCheckout(USER_UID)

      expect(mockAuthenticate).toHaveBeenCalledTimes(1)
      expect(mockRegisterOrder).toHaveBeenCalledWith(
        'paymob-auth-token',
        9900, // 99 EGP × 100
        expect.stringMatching(/^hamama_plus_/),
      )
      expect(mockRequestPaymentKey).toHaveBeenCalledTimes(1)
      expect(result.paymentToken).toBe('paymob-payment-key-abc')
      expect(result.redirectUrl).toBeNull()
    })

    it('AC5: throws SUBSCRIPTION_ALREADY_ACTIVE when active subscription exists', async () => {
      mockSubFindUnique.mockResolvedValue(makeSub())

      await expect(service.initiateCheckout(USER_UID)).rejects.toBeInstanceOf(ConflictException)
    })

    it('allows checkout when subscription is expired', async () => {
      mockSubFindUnique.mockResolvedValue(makeSub({ status: 'active', expiresAt: PAST }))

      const result = await service.initiateCheckout(USER_UID)
      expect(result.paymentToken).toBe('paymob-payment-key-abc')
    })
  })

  // ─── handleWebhook ────────────────────────────────────────────────────────

  describe('handleWebhook', () => {
    it('AC5: upserts active subscription on success=true', async () => {
      const merchantOrderId = `hamama_plus_${USER_ID}_1234567890`
      const body = makeWebhookBody(merchantOrderId, true)

      await service.handleWebhook(body, 'valid-hmac')

      expect(mockSubUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: USER_ID },
          create: expect.objectContaining({ userId: USER_ID, status: 'active' }),
          update: expect.objectContaining({ status: 'active' }),
        }),
      )
    })

    it('AC5: does nothing on success=false', async () => {
      const merchantOrderId = `hamama_plus_${USER_ID}_1234567890`
      const body = makeWebhookBody(merchantOrderId, false)

      await service.handleWebhook(body, 'valid-hmac')

      expect(mockSubUpsert).not.toHaveBeenCalled()
    })

    it('AC5: ignores invalid HMAC without throwing', async () => {
      mockValidateHmac.mockReturnValue(false)
      const body = makeWebhookBody(`hamama_plus_${USER_ID}_123`, true)

      await expect(service.handleWebhook(body, 'bad-hmac')).resolves.toBeUndefined()
      expect(mockSubUpsert).not.toHaveBeenCalled()
    })

    it('ignores unrecognised merchant_order_id format', async () => {
      const body = makeWebhookBody('order_99999', true)

      await service.handleWebhook(body, 'valid-hmac')

      expect(mockSubUpsert).not.toHaveBeenCalled()
    })

    it('ignores webhook with missing obj', async () => {
      await service.handleWebhook({}, 'valid-hmac')
      expect(mockSubUpsert).not.toHaveBeenCalled()
    })
  })

  // ─── cancelSubscription ──────────────────────────────────────────────────

  describe('cancelSubscription', () => {
    it('AC7: sets autoRenew=false and returns updated subscription', async () => {
      mockSubFindUnique.mockResolvedValue(makeSub())
      mockSubUpdate.mockResolvedValue(makeSub({ autoRenew: false }))

      const result = await service.cancelSubscription(USER_UID)

      expect(mockSubUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: USER_ID },
          data: expect.objectContaining({ autoRenew: false }),
        }),
      )
      expect(result.isActive).toBe(true)   // Still active
      expect(result.autoRenew).toBe(false)
    })

    it('AC7: throws NO_ACTIVE_SUBSCRIPTION when no subscription exists', async () => {
      await expect(service.cancelSubscription(USER_UID)).rejects.toBeInstanceOf(
        BadRequestException,
      )
    })

    it('AC7: throws when subscription is expired', async () => {
      mockSubFindUnique.mockResolvedValue(makeSub({ status: 'active', expiresAt: PAST }))

      await expect(service.cancelSubscription(USER_UID)).rejects.toBeInstanceOf(
        BadRequestException,
      )
    })
  })

  // ─── getActiveSubscription (internal) ────────────────────────────────────

  describe('getActiveSubscription', () => {
    it('returns null when no subscription exists', async () => {
      const result = await service.getActiveSubscription(USER_ID)
      expect(result).toBeNull()
    })

    it('returns null when subscription is expired', async () => {
      mockSubFindUnique.mockResolvedValue(makeSub({ status: 'active', expiresAt: PAST }))
      const result = await service.getActiveSubscription(USER_ID)
      expect(result).toBeNull()
    })

    it('returns subscription data when active', async () => {
      mockSubFindUnique.mockResolvedValue(makeSub())
      const result = await service.getActiveSubscription(USER_ID)
      expect(result).not.toBeNull()
      expect(result!.expiresAt).toEqual(FUTURE)
    })
  })
})
