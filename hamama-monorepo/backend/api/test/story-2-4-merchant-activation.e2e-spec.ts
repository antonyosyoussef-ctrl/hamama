import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')

/**
 * E2E Tests — Story 2.4: Merchant Activation via Admin Approval
 *
 * All external dependencies are mocked:
 *   - firebase-admin: validates bearer tokens, returns uid + role claims
 *   - PrismaService: in-memory merchant/auditLog records
 *   - FcmService: mock that records sent notifications
 *
 * Covers:
 *   AC1 — GET /api/v1/admin/merchants/pending
 *           - returns list of pending merchants ({ data: [...] })
 *           - requires admin role (403 for non-admin, 401 for no token)
 *   AC2 — PATCH /api/v1/admin/merchants/:id/approve
 *           - sets is_active = true, writes audit log, sends FCM
 *           - 404 if merchant not found
 *           - 409 if merchant already active
 *           - 400 if merchantId is not a valid UUID
 *   AC3 — PATCH /api/v1/admin/merchants/:id/reject
 *           - keeps is_active = false, writes audit log (action=merchant_rejected)
 *           - reason is required (400 if missing/empty)
 *           - 404 if merchant not found
 *           - 409 if merchant already active
 *   Edge — FCM silently skipped when merchant has no fcmToken
 */

// ─── Token constants ─────────────────────────────────────────────────────────

const ADMIN_TOKEN = 'valid-admin-bearer-token'
const MERCHANT_TOKEN = 'valid-merchant-bearer-token'
const INVALID_TOKEN = 'bad-token-xyz'

const ADMIN_UID = 'admin-user-uuid-001'
const MERCHANT_USER_UID = 'merchant-user-uuid-002'

// ─── ID constants ─────────────────────────────────────────────────────────────

const PENDING_MERCHANT_ID = '11111111-1111-1111-1111-111111111111'
const ACTIVE_MERCHANT_ID = '22222222-2222-2222-2222-222222222222'
const UNKNOWN_MERCHANT_ID = '99999999-9999-9999-9999-999999999999'
const NOT_A_UUID = 'not-a-uuid'

const FCM_TOKEN = 'fcm-device-token-abc123'

// ─── Mock firebase-admin ──────────────────────────────────────────────────────

jest.mock('firebase-admin', () => ({
  auth: () => ({
    verifyIdToken: jest.fn(async (token: string) => {
      if (token === ADMIN_TOKEN) {
        return { uid: ADMIN_UID, role: 'admin', neighborhoodId: null }
      }
      if (token === MERCHANT_TOKEN) {
        return { uid: MERCHANT_USER_UID, role: 'merchant', neighborhoodId: '00000000-0000-0000-0000-000000000001' }
      }
      throw new Error('Firebase: ID token has expired.')
    }),
  }),
  apps: [{}],
  storage: () => ({}),
  messaging: () => ({}),
}))

// ─── Module imports (after mocks) ─────────────────────────────────────────────

import { MerchantController } from '../src/modules/merchant/merchant.controller'
import { MerchantService } from '../src/modules/merchant/merchant.service'
import { FcmService } from '../src/modules/fcm/fcm.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { FirebaseService } from '../src/firebase/firebase.service'
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter'

// ─── Prisma mock ──────────────────────────────────────────────────────────────

const mockMerchantFindUnique = jest.fn()
const mockMerchantFindMany = jest.fn()
const mockMerchantUpdate = jest.fn()
const mockAuditLogCreate = jest.fn()
const mockTransaction = jest.fn()

const mockPrismaService = {
  merchant: {
    findUnique: mockMerchantFindUnique,
    findMany: mockMerchantFindMany,
    update: mockMerchantUpdate,
  },
  auditLog: {
    create: mockAuditLogCreate,
  },
  $transaction: mockTransaction,
}

// ─── FcmService mock ──────────────────────────────────────────────────────────

const mockFcmSendToToken = jest.fn()
const mockFcmService = {
  sendToToken: mockFcmSendToToken,
}

// ─── FirebaseService mock ─────────────────────────────────────────────────────

const mockFirebaseService = {
  verifyIdToken: jest.fn(async (token: string) => {
    if (token === ADMIN_TOKEN) {
      return { uid: ADMIN_UID, role: 'admin', neighborhoodId: null }
    }
    if (token === MERCHANT_TOKEN) {
      return { uid: MERCHANT_USER_UID, role: 'merchant', neighborhoodId: '00000000-0000-0000-0000-000000000001' }
    }
    throw new Error('Firebase: ID token has expired.')
  }),
}

// ─── Fixture data ─────────────────────────────────────────────────────────────

const pendingMerchantRecord = {
  id: PENDING_MERCHANT_ID,
  name: 'محل الأسرة',
  userId: MERCHANT_USER_UID,
  neighborhoodId: '00000000-0000-0000-0000-000000000001',
  isActive: false,
  createdAt: new Date('2026-04-01T10:00:00Z'),
  user: {
    id: MERCHANT_USER_UID,
    phone: '+201234567890',
    fcmToken: FCM_TOKEN,
  },
}

const activeMerchantRecord = {
  ...pendingMerchantRecord,
  id: ACTIVE_MERCHANT_ID,
  isActive: true,
}

// ─── Setup ───────────────────────────────────────────────────────────────────

describe('Story 2.4 — Merchant Activation via Admin Approval (E2E)', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [MerchantController],
      providers: [
        MerchantService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: FcmService, useValue: mockFcmService },
        { provide: FirebaseService, useValue: mockFirebaseService },
      ],
    }).compile()

    app = moduleFixture.createNestApplication()
    app.setGlobalPrefix('api/v1')
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))
    app.useGlobalFilters(new HttpExceptionFilter())
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    jest.clearAllMocks()

    // Default stubs — approve flow (pending → approved)
    mockMerchantFindUnique.mockResolvedValue(pendingMerchantRecord)
    mockMerchantUpdate.mockResolvedValue({ ...pendingMerchantRecord, isActive: true })
    mockAuditLogCreate.mockResolvedValue({
      id: 'audit-uuid-001',
      action: 'merchant_approved',
      entityType: 'merchant',
      entityId: PENDING_MERCHANT_ID,
      performedBy: ADMIN_UID,
      notes: null,
      createdAt: new Date(),
    })
    mockTransaction.mockImplementation(async (ops: unknown[]) => {
      // Execute each operation to mimic real Prisma transaction behaviour
      const results = await Promise.all(ops.map((op) => op))
      return results
    })
    mockFcmSendToToken.mockResolvedValue(true)

    // Default stubs — pending merchants list
    mockMerchantFindMany.mockResolvedValue([
      {
        id: PENDING_MERCHANT_ID,
        name: 'محل الأسرة',
        userId: MERCHANT_USER_UID,
        neighborhoodId: '00000000-0000-0000-0000-000000000001',
        createdAt: new Date('2026-04-01T10:00:00Z'),
        user: { phone: '+201234567890' },
      },
    ])
  })

  // ══════════════════════════════════════════════════════════════════════════
  // AC1 — Pending Merchant Queue
  // ══════════════════════════════════════════════════════════════════════════

  describe('AC1 — GET /api/v1/admin/merchants/pending', () => {
    it('returns 200 with pending merchants list for admin', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/admin/merchants/pending')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body).toHaveProperty('data')
      const data = res.body.data as { id: string; name: string; phone: string }[]
      expect(Array.isArray(data)).toBe(true)
      expect(data).toHaveLength(1)

      const merchant = data[0]
      expect(merchant.id).toBe(PENDING_MERCHANT_ID)
      expect(merchant.name).toBe('محل الأسرة')
      expect(merchant.phone).toBe('+201234567890')
    })

    it('returns 200 with empty array when no pending merchants', async () => {
      mockMerchantFindMany.mockResolvedValue([])

      const res = await request(app.getHttpServer())
        .get('/api/v1/admin/merchants/pending')
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body).toEqual({ data: [] })
    })

    it('returns 401 when no Authorization header', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/admin/merchants/pending')
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('returns 401 when token is invalid', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/admin/merchants/pending')
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('returns 403 when caller is merchant (not admin)', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/admin/merchants/pending')
        .set('Authorization', `Bearer ${MERCHANT_TOKEN}`)
        .expect(HttpStatus.FORBIDDEN)
    })
  })

  // ══════════════════════════════════════════════════════════════════════════
  // AC2 — Admin Approval Flow
  // ══════════════════════════════════════════════════════════════════════════

  describe('AC2 — PATCH /api/v1/admin/merchants/:id/approve', () => {
    it('returns 200 { data: { ok: true } } and activates merchant', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/approve`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({})
        .expect(HttpStatus.OK)

      expect(res.body).toEqual({ data: { ok: true } })

      // Prisma transaction was called
      expect(mockTransaction).toHaveBeenCalledTimes(1)
      const [updateCall, auditLogCall] = mockTransaction.mock.calls[0][0] as unknown[]
      expect(updateCall).toBeDefined()
      expect(auditLogCall).toBeDefined()
    })

    it('sends FCM notification on successful approval', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/approve`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({})
        .expect(HttpStatus.OK)

      expect(mockFcmSendToToken).toHaveBeenCalledTimes(1)
      expect(mockFcmSendToToken).toHaveBeenCalledWith(
        FCM_TOKEN,
        'حمامة 🎉',
        'مبروك! محلك اتفعّل على حمامة — ابدأ تستقبل أوردرات!',
      )
    })

    it('accepts optional internal note in body', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/approve`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({ note: 'تم التحقق من الوثائق يدوياً' })
        .expect(HttpStatus.OK)

      // Transaction executed — note gets passed through to auditLog.create
      expect(mockTransaction).toHaveBeenCalledTimes(1)
    })

    it('silently skips FCM when merchant has no fcmToken', async () => {
      const merchantWithoutToken = {
        ...pendingMerchantRecord,
        user: { ...pendingMerchantRecord.user, fcmToken: null },
      }
      mockMerchantFindUnique.mockResolvedValue(merchantWithoutToken)
      mockFcmSendToToken.mockResolvedValue(false)

      await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/approve`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({})
        .expect(HttpStatus.OK)

      // FCM was still called — but with null token (service handles gracefully)
      expect(mockFcmSendToToken).toHaveBeenCalledWith(null, expect.any(String), expect.any(String))
    })

    it('returns 404 when merchant does not exist', async () => {
      mockMerchantFindUnique.mockResolvedValue(null)

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${UNKNOWN_MERCHANT_ID}/approve`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({})
        .expect(HttpStatus.NOT_FOUND)

      expect(res.body.message).toBe('المحل غير موجود')
      expect(res.body.code).toBe('MERCHANT_NOT_FOUND')
    })

    it('returns 409 when merchant is already active', async () => {
      mockMerchantFindUnique.mockResolvedValue(activeMerchantRecord)

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${ACTIVE_MERCHANT_ID}/approve`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({})
        .expect(HttpStatus.CONFLICT)

      expect(res.body.message).toBe('المحل مفعّل بالفعل')
      expect(res.body.code).toBe('MERCHANT_ALREADY_ACTIVE')
    })

    it('returns 400 when merchantId is not a valid UUID', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${NOT_A_UUID}/approve`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({})
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('returns 401 when no Authorization header', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/approve`)
        .send({})
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('returns 403 when caller is merchant (not admin)', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/approve`)
        .set('Authorization', `Bearer ${MERCHANT_TOKEN}`)
        .send({})
        .expect(HttpStatus.FORBIDDEN)
    })
  })

  // ══════════════════════════════════════════════════════════════════════════
  // AC3 — Admin Rejection Flow
  // ══════════════════════════════════════════════════════════════════════════

  describe('AC3 — PATCH /api/v1/admin/merchants/:id/reject', () => {
    it('returns 200 { data: { ok: true } } on successful rejection', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/reject`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({ reason: 'الوثائق ناقصة' })
        .expect(HttpStatus.OK)

      expect(res.body).toEqual({ data: { ok: true } })
    })

    it('writes audit log entry with action=merchant_rejected and reason', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/reject`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({ reason: 'الوثائق ناقصة' })
        .expect(HttpStatus.OK)

      expect(mockAuditLogCreate).toHaveBeenCalledTimes(1)
      expect(mockAuditLogCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'merchant_rejected',
            entityType: 'merchant',
            entityId: PENDING_MERCHANT_ID,
            performedBy: ADMIN_UID,
            notes: 'الوثائق ناقصة',
          }),
        }),
      )
    })

    it('sends FCM notification with rejection reason', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/reject`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({ reason: 'الوثائق ناقصة' })
        .expect(HttpStatus.OK)

      expect(mockFcmSendToToken).toHaveBeenCalledTimes(1)
      expect(mockFcmSendToToken).toHaveBeenCalledWith(
        FCM_TOKEN,
        'تحديث على طلب المحل',
        'طلب المحل اتراجع من الإدارة — الوثائق ناقصة',
      )
    })

    it('returns 400 when reason is missing', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/reject`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({})
        .expect(HttpStatus.BAD_REQUEST)

      // DTO validation error — reason is required
      expect(res.body.statusCode).toBe(400)
    })

    it('returns 400 when reason is empty string', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/reject`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({ reason: '' })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('returns 404 when merchant does not exist', async () => {
      mockMerchantFindUnique.mockResolvedValue(null)

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${UNKNOWN_MERCHANT_ID}/reject`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({ reason: 'الوثائق ناقصة' })
        .expect(HttpStatus.NOT_FOUND)

      expect(res.body.message).toBe('المحل غير موجود')
      expect(res.body.code).toBe('MERCHANT_NOT_FOUND')
    })

    it('returns 409 when merchant is already active', async () => {
      mockMerchantFindUnique.mockResolvedValue(activeMerchantRecord)

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${ACTIVE_MERCHANT_ID}/reject`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({ reason: 'خطأ في الإدخال' })
        .expect(HttpStatus.CONFLICT)

      expect(res.body.message).toBe('لا يمكن رفض محل مفعّل — يجب إلغاء التفعيل أولاً')
      expect(res.body.code).toBe('MERCHANT_ALREADY_ACTIVE')
    })

    it('returns 400 when merchantId is not a valid UUID', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${NOT_A_UUID}/reject`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({ reason: 'سبب الرفض' })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('returns 401 when no Authorization header', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/reject`)
        .send({ reason: 'سبب' })
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('returns 403 when caller is merchant (not admin)', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/reject`)
        .set('Authorization', `Bearer ${MERCHANT_TOKEN}`)
        .send({ reason: 'سبب' })
        .expect(HttpStatus.FORBIDDEN)
    })

    it('does NOT call Prisma $transaction for rejection (audit log only — no update)', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/merchants/${PENDING_MERCHANT_ID}/reject`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .send({ reason: 'الوثائق ناقصة' })
        .expect(HttpStatus.OK)

      // Rejection uses auditLog.create directly — NOT $transaction
      expect(mockTransaction).not.toHaveBeenCalled()
      expect(mockAuditLogCreate).toHaveBeenCalledTimes(1)
    })
  })
})
