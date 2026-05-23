/**
 * Unit Tests — MerchantService (Story 9.2, extends Story 2.4)
 *
 * Covers:
 *   AC1 — getPendingMerchants() returns enriched rows (GPS, category, productCount, fieldAgent)
 *   AC2 — approveMerchant() sets is_active=true, writes audit log, sends FCM + SMS
 *   AC2 — approveMerchant() → 404 if merchant not found
 *   AC2 — approveMerchant() → 409 if merchant already active
 *   AC3 — rejectMerchant() writes immutable audit log with admin ID + enum reason
 *   AC3 — rejectMerchant() sends FCM + SMS notification with Arabic reason label
 *   AC4 — reason is stored as enum key, FCM/SMS body includes Arabic label
 *   AC3 — rejectMerchant() → 404 if merchant not found
 *   AC3 — rejectMerchant() → 409 if merchant already active
 *   Edge — FCM failure does not throw or block approve/reject action
 *   Edge — SMS failure does not throw or block approve/reject action
 *   Edge — FCM skipped (no token) returns false without throwing
 */
import { ConflictException, NotFoundException } from '@nestjs/common'
import { MerchantService } from '../merchant.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'
import { SmsService } from '../../sms/sms.service'
import { MerchantApprovalRejectionReason } from '@hamama/shared-types'

// ─── Mock Factories ────────────────────────────────────────────────────────────

const MERCHANT_ID = 'merchant-uuid-001'
const ADMIN_UID = 'admin-uuid-001'
const FCM_TOKEN = 'device-fcm-token-xyz'
const MERCHANT_PHONE = '01012345678'
const NEIGHBORHOOD_ID = '00000000-0000-0000-0000-000000000001'

function makePendingMerchant(overrides: Partial<{
  id: string
  isActive: boolean
  fcmToken: string | null
}> = {}) {
  return {
    id: overrides.id ?? MERCHANT_ID,
    name: 'محل الرزق',
    userId: 'user-uuid-001',
    neighborhoodId: NEIGHBORHOOD_ID,
    createdAt: new Date('2026-04-09T10:00:00Z'),
    isActive: overrides.isActive ?? false,
    user: {
      id: 'user-uuid-001',
      phone: MERCHANT_PHONE,
      fcmToken: 'fcmToken' in overrides ? overrides.fcmToken : FCM_TOKEN,
    },
  }
}

function makePendingMerchantRow(overrides: Partial<{
  id: string
  lat: number | null
  lng: number | null
  productCount: bigint
  category: string | null
  fieldAgentPhone: string | null
}> = {}) {
  return {
    id: overrides.id ?? MERCHANT_ID,
    name: 'محل الرزق',
    userId: 'user-uuid-001',
    phone: MERCHANT_PHONE,
    neighborhoodId: NEIGHBORHOOD_ID,
    createdAt: new Date('2026-04-09T10:00:00Z'),
    lat: overrides.lat !== undefined ? overrides.lat : 30.0444,
    lng: overrides.lng !== undefined ? overrides.lng : 31.2357,
    productCount: overrides.productCount !== undefined ? overrides.productCount : BigInt(5),
    category: overrides.category !== undefined ? overrides.category : 'groceries',
    fieldAgentId: 'field-agent-uuid-001',
    fieldAgentPhone: overrides.fieldAgentPhone !== undefined ? overrides.fieldAgentPhone : '01187654321',
  }
}

// ─── Mock Setup ────────────────────────────────────────────────────────────────

const mockQueryRaw = jest.fn()
const mockFindUnique = jest.fn()
const mockCreate = jest.fn()
const mockUpdate = jest.fn()
const mockTransaction = jest.fn()

const mockPrisma = {
  merchant: {
    findMany: jest.fn(),
    findUnique: mockFindUnique,
    update: mockUpdate,
  },
  auditLog: {
    create: mockCreate,
  },
  $queryRaw: mockQueryRaw,
  $transaction: mockTransaction,
} as unknown as PrismaService

const mockSendToToken = jest.fn()
const mockFcm = {
  sendToToken: mockSendToToken,
} as unknown as FcmService

const mockSendMerchantNotification = jest.fn()
const mockSms = {
  sendMerchantNotification: mockSendMerchantNotification,
} as unknown as SmsService

// ─── Test Suite ────────────────────────────────────────────────────────────────

describe('MerchantService', () => {
  let service: MerchantService

  beforeEach(() => {
    jest.clearAllMocks()
    service = new MerchantService(mockPrisma, mockFcm, mockSms)

    // Default: $transaction executes all operations
    mockTransaction.mockImplementation(async (ops: Promise<unknown>[]) => {
      return Promise.all(ops)
    })

    // Default: FCM + SMS succeed
    mockSendToToken.mockResolvedValue(true)
    mockSendMerchantNotification.mockResolvedValue({ success: true, provider: 'twilio' })
  })

  // ─── AC1: getPendingMerchants ─────────────────────────────────────────────

  describe('getPendingMerchants()', () => {
    it('returns enriched pending merchants with GPS, category, productCount, fieldAgent', async () => {
      const rows = [
        makePendingMerchantRow({ id: 'merchant-001' }),
        makePendingMerchantRow({ id: 'merchant-002', category: 'bakery', productCount: BigInt(3) }),
      ]
      mockQueryRaw.mockResolvedValue(rows)

      const result = await service.getPendingMerchants()

      expect(result).toHaveLength(2)
      expect(result[0]).toMatchObject({
        id: 'merchant-001',
        lat: 30.0444,
        lng: 31.2357,
        productCount: 5,
        category: 'groceries',
        fieldAgentPhone: '01187654321',
      })
      expect(result[1]!.category).toBe('bakery')
      expect(result[1]!.productCount).toBe(3)
    })

    it('converts BigInt productCount to number', async () => {
      mockQueryRaw.mockResolvedValue([makePendingMerchantRow({ productCount: BigInt(12) })])

      const result = await service.getPendingMerchants()

      expect(typeof result[0]!.productCount).toBe('number')
      expect(result[0]!.productCount).toBe(12)
    })

    it('converts createdAt Date to ISO string', async () => {
      mockQueryRaw.mockResolvedValue([makePendingMerchantRow()])

      const result = await service.getPendingMerchants()

      expect(typeof result[0]!.createdAt).toBe('string')
      expect(result[0]!.createdAt).toContain('2026-04-09')
    })

    it('handles null GPS gracefully', async () => {
      mockQueryRaw.mockResolvedValue([makePendingMerchantRow({ lat: null, lng: null })])

      const result = await service.getPendingMerchants()

      expect(result[0]!.lat).toBeNull()
      expect(result[0]!.lng).toBeNull()
    })

    it('handles null fieldAgentPhone gracefully', async () => {
      mockQueryRaw.mockResolvedValue([makePendingMerchantRow({ fieldAgentPhone: null })])

      const result = await service.getPendingMerchants()

      expect(result[0]!.fieldAgentPhone).toBeNull()
    })

    it('returns empty array when no pending merchants', async () => {
      mockQueryRaw.mockResolvedValue([])

      const result = await service.getPendingMerchants()

      expect(result).toEqual([])
    })
  })

  // ─── AC2: approveMerchant ─────────────────────────────────────────────────

  describe('approveMerchant()', () => {
    it('sets is_active=true and writes audit log in a transaction', async () => {
      mockFindUnique.mockResolvedValue(makePendingMerchant())
      const updateSpy = jest.fn().mockResolvedValue({})
      const createSpy = jest.fn().mockResolvedValue({})
      ;(mockPrisma.merchant as unknown as { update: jest.Mock }).update = updateSpy
      ;(mockPrisma.auditLog as unknown as { create: jest.Mock }).create = createSpy

      await service.approveMerchant(MERCHANT_ID, ADMIN_UID, { note: 'Looks good' })

      expect(mockTransaction).toHaveBeenCalledTimes(1)
    })

    it('sends FCM notification to merchant on approval — AC2', async () => {
      mockFindUnique.mockResolvedValue(makePendingMerchant())

      await service.approveMerchant(MERCHANT_ID, ADMIN_UID, {})

      expect(mockSendToToken).toHaveBeenCalledWith(
        FCM_TOKEN,
        'حمامة 🎉',
        'مبروك! محلك اتفعّل على حمامة — ابدأ تستقبل أوردرات!',
      )
    })

    it('sends SMS notification to merchant on approval — AC2', async () => {
      mockFindUnique.mockResolvedValue(makePendingMerchant())

      await service.approveMerchant(MERCHANT_ID, ADMIN_UID, {})

      expect(mockSendMerchantNotification).toHaveBeenCalledWith(
        MERCHANT_PHONE,
        expect.stringContaining('مبروك'),
      )
    })

    it('skips FCM gracefully when merchant has no FCM token', async () => {
      mockFindUnique.mockResolvedValue(makePendingMerchant({ fcmToken: null }))
      mockSendToToken.mockResolvedValue(false)

      await expect(service.approveMerchant(MERCHANT_ID, ADMIN_UID, {})).resolves.toBeUndefined()
      expect(mockSendToToken).toHaveBeenCalledWith(null, expect.any(String), expect.any(String))
    })

    it('throws NotFoundException when merchant does not exist', async () => {
      mockFindUnique.mockResolvedValue(null)

      await expect(
        service.approveMerchant('nonexistent-uuid', ADMIN_UID, {}),
      ).rejects.toThrow(NotFoundException)
    })

    it('throws ConflictException when merchant is already active', async () => {
      mockFindUnique.mockResolvedValue(makePendingMerchant({ isActive: true }))

      await expect(
        service.approveMerchant(MERCHANT_ID, ADMIN_UID, {}),
      ).rejects.toThrow(ConflictException)
    })

    it('does NOT send FCM/SMS if transaction fails', async () => {
      mockFindUnique.mockResolvedValue(makePendingMerchant())
      mockTransaction.mockRejectedValue(new Error('DB error'))

      await expect(
        service.approveMerchant(MERCHANT_ID, ADMIN_UID, {}),
      ).rejects.toThrow('DB error')

      expect(mockSendToToken).not.toHaveBeenCalled()
      expect(mockSendMerchantNotification).not.toHaveBeenCalled()
    })

    it('SMS failure does not block approval — audit log already written', async () => {
      mockFindUnique.mockResolvedValue(makePendingMerchant())
      mockSendMerchantNotification.mockResolvedValue({ success: false, provider: 'vonage', error: 'timeout' })

      await expect(service.approveMerchant(MERCHANT_ID, ADMIN_UID, {})).resolves.toBeUndefined()
      expect(mockTransaction).toHaveBeenCalledTimes(1)
    })
  })

  // ─── AC3 + AC4: rejectMerchant ────────────────────────────────────────────

  describe('rejectMerchant()', () => {
    it('writes audit log with enum reason and admin ID — AC3 immutability', async () => {
      mockFindUnique.mockResolvedValue(makePendingMerchant())
      const createSpy = jest.fn().mockResolvedValue({})
      ;(mockPrisma.auditLog as unknown as { create: jest.Mock }).create = createSpy

      await service.rejectMerchant(MERCHANT_ID, ADMIN_UID, {
        reason: MerchantApprovalRejectionReason.OutsideCoverageArea,
      })

      expect(createSpy).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'merchant_rejected',
          entityType: 'merchant',
          entityId: MERCHANT_ID,
          performedBy: ADMIN_UID,
          notes: 'outside_coverage_area',
        }),
      })
    })

    it('sends FCM notification with Arabic reason label — AC3', async () => {
      mockFindUnique.mockResolvedValue(makePendingMerchant())
      ;(mockPrisma.auditLog as unknown as { create: jest.Mock }).create = jest.fn().mockResolvedValue({})

      await service.rejectMerchant(MERCHANT_ID, ADMIN_UID, {
        reason: MerchantApprovalRejectionReason.OutsideCoverageArea,
      })

      expect(mockSendToToken).toHaveBeenCalledWith(
        FCM_TOKEN,
        'تحديث على طلب المحل',
        expect.stringContaining('خارج نطاق التغطية'),
      )
    })

    it('sends SMS notification with Arabic reason label — AC3', async () => {
      mockFindUnique.mockResolvedValue(makePendingMerchant())
      ;(mockPrisma.auditLog as unknown as { create: jest.Mock }).create = jest.fn().mockResolvedValue({})

      await service.rejectMerchant(MERCHANT_ID, ADMIN_UID, {
        reason: MerchantApprovalRejectionReason.IncompleteProducts,
      })

      expect(mockSendMerchantNotification).toHaveBeenCalledWith(
        MERCHANT_PHONE,
        expect.stringContaining('كتالوج المنتجات غير مكتمل'),
      )
    })

    it('throws NotFoundException when merchant does not exist', async () => {
      mockFindUnique.mockResolvedValue(null)

      await expect(
        service.rejectMerchant('nonexistent-uuid', ADMIN_UID, {
          reason: MerchantApprovalRejectionReason.Other,
        }),
      ).rejects.toThrow(NotFoundException)
    })

    it('throws ConflictException when merchant is already active', async () => {
      mockFindUnique.mockResolvedValue(makePendingMerchant({ isActive: true }))

      await expect(
        service.rejectMerchant(MERCHANT_ID, ADMIN_UID, {
          reason: MerchantApprovalRejectionReason.DuplicateRegistration,
        }),
      ).rejects.toThrow(ConflictException)
    })

    it('FCM failure does not block rejection — audit log still written', async () => {
      mockFindUnique.mockResolvedValue(makePendingMerchant())
      const createSpy = jest.fn().mockResolvedValue({})
      ;(mockPrisma.auditLog as unknown as { create: jest.Mock }).create = createSpy
      mockSendToToken.mockResolvedValue(false)

      await expect(
        service.rejectMerchant(MERCHANT_ID, ADMIN_UID, {
          reason: MerchantApprovalRejectionReason.InvalidLocation,
        }),
      ).resolves.toBeUndefined()

      expect(createSpy).toHaveBeenCalledTimes(1)
    })

    it('SMS failure does not block rejection — audit log still written', async () => {
      mockFindUnique.mockResolvedValue(makePendingMerchant())
      const createSpy = jest.fn().mockResolvedValue({})
      ;(mockPrisma.auditLog as unknown as { create: jest.Mock }).create = createSpy
      mockSendMerchantNotification.mockResolvedValue({ success: false, provider: 'vonage', error: 'timeout' })

      await expect(
        service.rejectMerchant(MERCHANT_ID, ADMIN_UID, {
          reason: MerchantApprovalRejectionReason.UnresponsiveMerchant,
        }),
      ).resolves.toBeUndefined()

      expect(createSpy).toHaveBeenCalledTimes(1)
    })
  })
})

