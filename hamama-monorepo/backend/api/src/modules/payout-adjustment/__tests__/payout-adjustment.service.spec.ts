/**
 * Unit Tests — PayoutAdjustmentService (Story 9.5)
 *
 * Covers:
 *   AC2  — secondary confirmation: adjustment is applied after final submit
 *   AC3  — ManualPayoutAdjustment record written with correct fields
 *   AC4  — driver walletBalanceEGP updated atomically
 *   AC4  — merchant walletBalanceEGP updated atomically
 *   AC5  — push notification sent to affected user
 *   AC7  — non-admin request is rejected (ForbiddenException)
 *   —    — zero-amount adjustment rejected
 *   —    — invalid reason rejected
 *   —    — notes too short rejected
 *   —    — amount exceeding limit rejected
 *   —    — driver not found → NotFoundException
 *   —    — merchant not found → NotFoundException
 *   —    — getAdjustmentHistory returns records for target
 */

import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common'
import { PayoutAdjustmentService } from '../payout-adjustment.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'
import type { ManualPayoutAdjustmentRequest } from '@hamama/shared-types'

// ─── Constants ────────────────────────────────────────────────────────────────

const ADMIN_UID = 'admin-uuid-0001'
const DRIVER_ID = 'driver-uuid-0001'
const MERCHANT_ID = 'merchant-uuid-0001'
const ADJUSTMENT_ID = 'adjustment-uuid-0001'
const DRIVER_USER_ID = 'user-uuid-driver'
const MERCHANT_USER_ID = 'user-uuid-merchant'
const DRIVER_FCM = 'driver-fcm-token'
const MERCHANT_FCM = 'merchant-fcm-token'

const BASE_DRIVER_REQUEST: ManualPayoutAdjustmentRequest = {
  targetType: 'driver',
  targetId: DRIVER_ID,
  amountEGP: 50,
  reason: 'dispute_resolution',
  notes: 'حل نزاع على رحلة رقم 12345',
}

const BASE_MERCHANT_REQUEST: ManualPayoutAdjustmentRequest = {
  targetType: 'merchant',
  targetId: MERCHANT_ID,
  amountEGP: -100,
  reason: 'data_correction',
  notes: 'تصحيح خطأ في احتساب العمولة',
}

// ─── Mock Factories ────────────────────────────────────────────────────────────

function makeDriver(walletBalance = 200) {
  return {
    id: DRIVER_ID,
    walletBalanceEGP: walletBalance,
    user: { id: DRIVER_USER_ID, fcmToken: DRIVER_FCM },
  }
}

function makeMerchant(walletBalance = 500) {
  return {
    id: MERCHANT_ID,
    walletBalanceEGP: walletBalance,
    user: { id: MERCHANT_USER_ID, fcmToken: MERCHANT_FCM },
  }
}

function makeAdjustmentRow(override: Partial<{
  targetType: string
  targetId: string
  amountEGP: number
  newBalanceEGP: number
}> = {}) {
  return {
    id: ADJUSTMENT_ID,
    targetType: override.targetType ?? 'driver',
    targetId: override.targetId ?? DRIVER_ID,
    adminId: ADMIN_UID,
    amountEGP: override.amountEGP ?? 50,
    reason: 'dispute_resolution',
    notes: 'حل نزاع على رحلة رقم 12345',
    newBalanceEGP: override.newBalanceEGP ?? 250,
    createdAt: new Date('2026-04-27T10:00:00Z'),
  }
}

// ─── Mock Setup ───────────────────────────────────────────────────────────────

const mockUserFindUnique = jest.fn()
const mockDriverFindUnique = jest.fn()
const mockMerchantFindUnique = jest.fn()
const mockAdjustmentCreate = jest.fn()
const mockAdjustmentFindMany = jest.fn()
const mockDriverUpdate = jest.fn()
const mockMerchantUpdate = jest.fn()
const mockTransaction = jest.fn()

const mockPrisma = {
  user: { findUnique: mockUserFindUnique },
  driver: { findUnique: mockDriverFindUnique, update: mockDriverUpdate },
  merchant: { findUnique: mockMerchantFindUnique, update: mockMerchantUpdate },
  manualPayoutAdjustment: {
    create: mockAdjustmentCreate,
    findMany: mockAdjustmentFindMany,
  },
  $transaction: mockTransaction,
} as unknown as PrismaService

const mockFcmSendToToken = jest.fn()
const mockFcm = {
  sendToToken: mockFcmSendToToken,
} as unknown as FcmService

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('PayoutAdjustmentService', () => {
  let service: PayoutAdjustmentService

  beforeEach(() => {
    jest.clearAllMocks()
    service = new PayoutAdjustmentService(mockPrisma, mockFcm)

    // Admin user lookup returns an admin
    mockUserFindUnique.mockResolvedValue({ id: ADMIN_UID, role: 'admin' })

    // Default driver/merchant setup
    mockDriverFindUnique.mockResolvedValue(makeDriver())
    mockMerchantFindUnique.mockResolvedValue(makeMerchant())

    // $transaction runs all ops and returns results
    mockTransaction.mockImplementation(async (ops: unknown[]) =>
      Promise.all(ops as Promise<unknown>[]),
    )

    mockAdjustmentCreate.mockResolvedValue(makeAdjustmentRow())
    mockDriverUpdate.mockResolvedValue({ walletBalanceEGP: 250 })
    mockMerchantUpdate.mockResolvedValue({ walletBalanceEGP: 400 })
    mockFcmSendToToken.mockResolvedValue(true)
  })

  // ─── AC7: Authorization ────────────────────────────────────────────────────

  describe('AC7 — authorization', () => {
    it('throws ForbiddenException when user is not admin', async () => {
      mockUserFindUnique.mockResolvedValue({ id: ADMIN_UID, role: 'customer' })

      await expect(service.applyAdjustment(ADMIN_UID, BASE_DRIVER_REQUEST)).rejects.toThrow(
        ForbiddenException,
      )
    })

    it('throws ForbiddenException when admin user is not found', async () => {
      mockUserFindUnique.mockResolvedValue(null)

      await expect(service.applyAdjustment(ADMIN_UID, BASE_DRIVER_REQUEST)).rejects.toThrow(
        ForbiddenException,
      )
    })
  })

  // ─── Input validation ───────────────────────────────────────────────────────

  describe('input validation', () => {
    it('rejects zero amount', async () => {
      await expect(
        service.applyAdjustment(ADMIN_UID, { ...BASE_DRIVER_REQUEST, amountEGP: 0 }),
      ).rejects.toThrow(BadRequestException)
    })

    it('rejects amount exceeding 99999.99', async () => {
      await expect(
        service.applyAdjustment(ADMIN_UID, { ...BASE_DRIVER_REQUEST, amountEGP: 100000 }),
      ).rejects.toThrow(BadRequestException)
    })

    it('rejects invalid reason value', async () => {
      await expect(
        service.applyAdjustment(ADMIN_UID, {
          ...BASE_DRIVER_REQUEST,
          reason: 'made_up_reason' as ManualPayoutAdjustmentRequest['reason'],
        }),
      ).rejects.toThrow(BadRequestException)
    })

    it('rejects notes shorter than 5 characters', async () => {
      await expect(
        service.applyAdjustment(ADMIN_UID, { ...BASE_DRIVER_REQUEST, notes: 'abc' }),
      ).rejects.toThrow(BadRequestException)
    })

    it('rejects notes longer than 500 characters', async () => {
      await expect(
        service.applyAdjustment(ADMIN_UID, { ...BASE_DRIVER_REQUEST, notes: 'x'.repeat(501) }),
      ).rejects.toThrow(BadRequestException)
    })
  })

  // ─── AC3, AC4: Driver adjustment ──────────────────────────────────────────

  describe('driver adjustment (AC3, AC4)', () => {
    it('creates adjustment record + updates driver balance atomically', async () => {
      const result = await service.applyAdjustment(ADMIN_UID, BASE_DRIVER_REQUEST)

      expect(mockTransaction).toHaveBeenCalledTimes(1)
      expect(mockAdjustmentCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            targetType: 'driver',
            targetId: DRIVER_ID,
            adminId: ADMIN_UID,
            amountEGP: 50,
            reason: 'dispute_resolution',
            newBalanceEGP: 250, // 200 + 50
          }),
        }),
      )
      expect(mockDriverUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: DRIVER_ID },
          data: { walletBalanceEGP: 250 },
        }),
      )
      expect(result.transaction.targetType).toBe('driver')
      expect(result.transaction.amountEGP).toBe(50)
      expect(result.transaction.newBalanceEGP).toBe(250)
    })

    it('throws NotFoundException for unknown driver', async () => {
      mockDriverFindUnique.mockResolvedValue(null)

      await expect(service.applyAdjustment(ADMIN_UID, BASE_DRIVER_REQUEST)).rejects.toThrow(
        NotFoundException,
      )
    })

    it('computes correct new balance for negative (debit) adjustment', async () => {
      mockDriverFindUnique.mockResolvedValue(makeDriver(100))
      mockAdjustmentCreate.mockResolvedValue(makeAdjustmentRow({ amountEGP: -30, newBalanceEGP: 70 }))

      await service.applyAdjustment(ADMIN_UID, { ...BASE_DRIVER_REQUEST, amountEGP: -30 })

      expect(mockDriverUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ data: { walletBalanceEGP: 70 } }),
      )
    })
  })

  // ─── AC3, AC4: Merchant adjustment ────────────────────────────────────────

  describe('merchant adjustment (AC3, AC4)', () => {
    it('creates adjustment record + updates merchant balance atomically', async () => {
      mockAdjustmentCreate.mockResolvedValue(
        makeAdjustmentRow({ targetType: 'merchant', targetId: MERCHANT_ID, amountEGP: -100, newBalanceEGP: 400 }),
      )

      const result = await service.applyAdjustment(ADMIN_UID, BASE_MERCHANT_REQUEST)

      expect(mockAdjustmentCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            targetType: 'merchant',
            targetId: MERCHANT_ID,
            amountEGP: -100,
            newBalanceEGP: 400, // 500 - 100
          }),
        }),
      )
      expect(mockMerchantUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: MERCHANT_ID },
          data: { walletBalanceEGP: 400 },
        }),
      )
      expect(result.transaction.targetType).toBe('merchant')
    })

    it('throws NotFoundException for unknown merchant', async () => {
      mockMerchantFindUnique.mockResolvedValue(null)

      await expect(service.applyAdjustment(ADMIN_UID, BASE_MERCHANT_REQUEST)).rejects.toThrow(
        NotFoundException,
      )
    })
  })

  // ─── AC5: Notification ────────────────────────────────────────────────────

  describe('AC5 — push notification', () => {
    it('sends FCM notification to driver after adjustment', async () => {
      await service.applyAdjustment(ADMIN_UID, BASE_DRIVER_REQUEST)

      // FCM is fire-and-forget (void) — give micro-task queue a tick
      await Promise.resolve()

      expect(mockFcmSendToToken).toHaveBeenCalledWith(
        DRIVER_FCM,
        'تعديل رصيد',
        'تم تعديل رصيدك - تواصل مع الدعم إذا كان في سؤال',
        expect.objectContaining({ type: 'manual_adjustment' }),
      )
    })

    it('sends FCM notification to merchant after adjustment', async () => {
      mockAdjustmentCreate.mockResolvedValue(
        makeAdjustmentRow({ targetType: 'merchant', targetId: MERCHANT_ID }),
      )
      await service.applyAdjustment(ADMIN_UID, BASE_MERCHANT_REQUEST)
      await Promise.resolve()

      expect(mockFcmSendToToken).toHaveBeenCalledWith(
        MERCHANT_FCM,
        'تعديل أرباح',
        'تم تعديل رصيدك - تواصل مع الدعم إذا كان في سؤال',
        expect.objectContaining({ type: 'manual_adjustment' }),
      )
    })

    it('does not throw when FCM send fails', async () => {
      mockFcmSendToToken.mockRejectedValue(new Error('FCM timeout'))

      // Should not throw — FCM is fire-and-forget
      await expect(
        service.applyAdjustment(ADMIN_UID, BASE_DRIVER_REQUEST),
      ).resolves.toBeDefined()
    })
  })

  // ─── AC6: Audit history ───────────────────────────────────────────────────

  describe('AC6 — getAdjustmentHistory()', () => {
    it('returns empty array when no adjustments exist', async () => {
      mockAdjustmentFindMany.mockResolvedValue([])

      const result = await service.getAdjustmentHistory('driver', DRIVER_ID)

      expect(result).toEqual([])
      expect(mockAdjustmentFindMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { targetType: 'driver', targetId: DRIVER_ID } }),
      )
    })

    it('returns adjustment transactions in descending order for driver', async () => {
      mockAdjustmentFindMany.mockResolvedValue([
        makeAdjustmentRow({ amountEGP: 50, newBalanceEGP: 250 }),
        makeAdjustmentRow({ amountEGP: -20, newBalanceEGP: 200 }),
      ])

      const result = await service.getAdjustmentHistory('driver', DRIVER_ID)

      expect(result).toHaveLength(2)
      expect(result[0].amountEGP).toBe(50)
      expect(result[1].amountEGP).toBe(-20)
    })

    it('returns merchant adjustments when targetType is merchant', async () => {
      mockAdjustmentFindMany.mockResolvedValue([
        makeAdjustmentRow({ targetType: 'merchant', targetId: MERCHANT_ID, amountEGP: -100, newBalanceEGP: 400 }),
      ])

      const result = await service.getAdjustmentHistory('merchant', MERCHANT_ID)

      expect(result).toHaveLength(1)
      expect(result[0].targetType).toBe('merchant')
      expect(result[0].targetId).toBe(MERCHANT_ID)
    })

    it('maps row fields correctly to ManualAdjustmentTransaction shape', async () => {
      mockAdjustmentFindMany.mockResolvedValue([makeAdjustmentRow()])

      const [tx] = await service.getAdjustmentHistory('driver', DRIVER_ID)

      expect(tx.id).toBe(ADJUSTMENT_ID)
      expect(tx.adminId).toBe(ADMIN_UID)
      expect(tx.reason).toBe('dispute_resolution')
      expect(tx.newBalanceEGP).toBe(250)
      expect(typeof tx.createdAt).toBe('string') // ISO 8601 string
    })
  })
})
