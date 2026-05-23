import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')
import { getQueueToken } from '@nestjs/bullmq'

/**
 * E2E Tests — Story 9.4: Platform Data CSV Export
 *
 * All external dependencies are mocked:
 *   - firebase-admin: validates bearer tokens, returns uid + role claims
 *   - PrismaService: mock order, user, and earnings data
 *   - BullMQ Queue: mock job enqueue for async threshold tests
 *   - RedisService: not exercised in sync path
 *
 * Covers:
 *   AC1 — GET /api/v1/admin/export/:type with type, dateFrom, dateTo, neighborhoodId
 *   AC2 — All three export types (orders, users, earnings) supported
 *   AC3 — CSV response contains UTF-8 BOM + Arabic headers
 *   AC4 — Date range >90 days triggers async job (returns jobId + message)
 *   AC5 — Only admins can export (403 for non-admin, 401 for no token)
 *         Audit log written per export request
 *   AC6 — PII fields excluded from CSV (paymob secrets, device tokens, etc.)
 */

// ─── Token constants ──────────────────────────────────────────────────────────

const ADMIN_TOKEN = 'valid-admin-bearer-token'
const MERCHANT_TOKEN = 'valid-merchant-bearer-token'

const ADMIN_UID = 'admin-user-uuid-001'
const ADMIN_DB_ID = '11111111-0000-0000-0000-000000000001'

// ─── ID constants ──────────────────────────────────────────────────────────────

const NEIGHBORHOOD_ID = '00000000-0000-0000-0000-000000000001'

// ─── Date helpers ──────────────────────────────────────────────────────────────

const DATE_FROM = '2026-01-01'
const DATE_TO = '2026-03-01'   // ~59 days → sync

// >90 days → async
const ASYNC_DATE_FROM = '2025-01-01'
const ASYNC_DATE_TO = '2026-04-01'

// ─── Mock firebase-admin ──────────────────────────────────────────────────────

jest.mock('firebase-admin', () => ({
  auth: () => ({
    verifyIdToken: jest.fn(async (token: string) => {
      if (token === ADMIN_TOKEN) {
        return { uid: ADMIN_UID, role: 'admin', neighborhoodId: null }
      }
      if (token === MERCHANT_TOKEN) {
        return { uid: 'merchant-uid', role: 'merchant', neighborhoodId: NEIGHBORHOOD_ID }
      }
      throw new Error('Firebase: ID token has expired.')
    }),
  }),
  apps: [{}],
  storage: () => ({}),
  messaging: () => ({}),
}))

// ─── Module imports (after mocks) ─────────────────────────────────────────────

import { AdminExportController } from '../src/modules/admin-export/admin-export.controller'
import { AdminExportService, EXPORT_QUEUE_NAME } from '../src/modules/admin-export/admin-export.service'
import { PrismaService } from '../src/prisma/prisma.service'
import { FirebaseService } from '../src/firebase/firebase.service'
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter'

// ─── Prisma mocks ─────────────────────────────────────────────────────────────

const mockOrderFindMany = jest.fn()
const mockUserFindMany = jest.fn()
const mockAuditLogCreate = jest.fn()

const mockPrismaService = {
  order: { findMany: mockOrderFindMany },
  user: {
    findMany: mockUserFindMany,
    findUnique: jest.fn().mockResolvedValue({
      id: ADMIN_DB_ID,
      role: 'admin',
      phone: '+20100000001',
    }),
  },
  auditLog: { create: mockAuditLogCreate },
}

// ─── Queue mock ───────────────────────────────────────────────────────────────

const mockQueueAdd = jest.fn()
const mockQueue = { add: mockQueueAdd }

// ─── FirebaseService mock ─────────────────────────────────────────────────────

const mockFirebaseService = {
  verifyIdToken: jest.fn(async (token: string) => {
    if (token === ADMIN_TOKEN) {
      return { uid: ADMIN_UID, role: 'admin', neighborhoodId: null }
    }
    if (token === MERCHANT_TOKEN) {
      return { uid: 'merchant-uid', role: 'merchant', neighborhoodId: NEIGHBORHOOD_ID }
    }
    throw new Error('Firebase: ID token has expired.')
  }),
}

// ─── Sample fixture data ──────────────────────────────────────────────────────

const sampleOrder = {
  id: 'aaaaaaaa-0000-0000-0000-000000000001',
  status: 'delivered',
  createdAt: new Date('2026-02-01T10:00:00Z'),
  totalAmount: { toString: () => '150.00' },
  deliveryFee: { toString: () => '15.00' },
  paymentMethod: 'cash',
  paymentStatus: 'collected',
  neighborhood: { displayNameAr: 'المعادي' },
  customer: { phone: '+201012345678' },
  driver: { firstName: 'علي' },
  items: [
    {
      merchantId: 'bbbbbbbb-0000-0000-0000-000000000001',
      merchant: { name: 'بقالة النور' },
    },
  ],
}

const sampleUser = {
  id: 'cccccccc-0000-0000-0000-000000000001',
  role: 'customer',
  phone: '+201098765432',
  accountStatus: 'active',
  createdAt: new Date('2026-01-15T08:00:00Z'),
  neighborhood: { displayNameAr: 'المعادي' },
}

// ─── Setup ────────────────────────────────────────────────────────────────────

describe('Story 9.4 — Platform Data CSV Export (E2E)', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AdminExportController],
      providers: [
        AdminExportService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: FirebaseService, useValue: mockFirebaseService },
        { provide: getQueueToken(EXPORT_QUEUE_NAME), useValue: mockQueue },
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
    mockOrderFindMany.mockResolvedValue([sampleOrder])
    mockUserFindMany.mockResolvedValue([sampleUser])
    mockAuditLogCreate.mockResolvedValue({ id: 'audit-001' })
    mockQueueAdd.mockResolvedValue({ id: 'job-001' })
  })

  // ─── AC5: Authorization ────────────────────────────────────────────────────

  describe('AC5 — Authorization', () => {
    it('returns 401 when no Authorization header is provided', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/admin/export/orders?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('returns 403 when called by a non-admin (merchant)', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/admin/export/orders?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${MERCHANT_TOKEN}`)
        .expect(HttpStatus.FORBIDDEN)
    })
  })

  // ─── AC1 + AC2: Export types ───────────────────────────────────────────────

  describe('AC1 + AC2 — Export types', () => {
    it('returns 400 for unsupported export type', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/admin/export/invoices?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('returns 400 when dateFrom is missing', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/admin/export/orders?dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('returns 400 when dateTo is missing', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/admin/export/orders?dateFrom=${DATE_FROM}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('returns 400 when dateFrom is after dateTo', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/admin/export/orders?dateFrom=2026-04-01&dateTo=2026-01-01`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('supports orders export type', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/admin/export/orders?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      expect((res.body as { async: boolean }).async).toBe(false)
    })

    it('supports users export type', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/admin/export/users?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      expect((res.body as { async: boolean }).async).toBe(false)
    })

    it('supports earnings export type', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/admin/export/earnings?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      expect((res.body as { async: boolean }).async).toBe(false)
    })

    it('accepts optional neighborhoodId filter', async () => {
      const res = await request(app.getHttpServer())
        .get(
          `/api/v1/admin/export/orders?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}&neighborhoodId=${NEIGHBORHOOD_ID}`,
        )
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      expect((res.body as { async: boolean }).async).toBe(false)
    })
  })

  // ─── AC3: UTF-8 BOM + Arabic headers ──────────────────────────────────────

  describe('AC3 — Excel compatibility (UTF-8 BOM + Arabic headers)', () => {
    it('orders CSV starts with UTF-8 BOM and has Arabic header', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/admin/export/orders?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      const body = res.body as { csv: string }
      expect(body.csv).toBeDefined()
      expect(body.csv.startsWith('\uFEFF')).toBe(true)
      expect(body.csv).toContain('رقم الطلب')
      expect(body.csv).toContain('الحالة')
    })

    it('users CSV has Arabic headers', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/admin/export/users?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      const body = res.body as { csv: string }
      expect(body.csv).toContain('الدور')
      expect(body.csv).toContain('حالة الحساب')
    })

    it('earnings CSV has Arabic headers', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/admin/export/earnings?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      const body = res.body as { csv: string }
      expect(body.csv).toContain('إجمالي الطلب')
      expect(body.csv).toContain('عمولة المنصة')
    })
  })

  // ─── AC4: Async threshold (>90 days) ──────────────────────────────────────

  describe('AC4 — Async export for large date ranges', () => {
    it('returns async response with jobId when range > 90 days', async () => {
      const res = await request(app.getHttpServer())
        .get(
          `/api/v1/admin/export/orders?dateFrom=${ASYNC_DATE_FROM}&dateTo=${ASYNC_DATE_TO}`,
        )
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      const body = res.body as { async: boolean; jobId: string; message: string }
      expect(body.async).toBe(true)
      expect(body.jobId).toBe('job-001')
      expect(body.message).toContain('التصدير قد يستغرق')
    })

    it('enqueues a BullMQ job for async export', async () => {
      await request(app.getHttpServer())
        .get(
          `/api/v1/admin/export/orders?dateFrom=${ASYNC_DATE_FROM}&dateTo=${ASYNC_DATE_TO}`,
        )
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(mockQueueAdd).toHaveBeenCalledTimes(1)
      expect(mockQueueAdd).toHaveBeenCalledWith(
        'csv-export',
        expect.objectContaining({
          type: 'orders',
          dateFrom: ASYNC_DATE_FROM,
          dateTo: ASYNC_DATE_TO,
          adminUserId: ADMIN_UID,
        }),
      )
    })

    it('does NOT enqueue a job for ranges ≤90 days (sync path)', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/admin/export/orders?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(mockQueueAdd).not.toHaveBeenCalled()
    })
  })

  // ─── AC5: Audit log ────────────────────────────────────────────────────────

  describe('AC5 — Audit log written per export', () => {
    it('writes audit log on every export request', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/admin/export/orders?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(mockAuditLogCreate).toHaveBeenCalledTimes(1)
      expect(mockAuditLogCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'export_orders',
            entityType: 'export',
            performedBy: ADMIN_UID,
          }),
        }),
      )
    })

    it('audit log notes include filter details', async () => {
      await request(app.getHttpServer())
        .get(
          `/api/v1/admin/export/users?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}&neighborhoodId=${NEIGHBORHOOD_ID}`,
        )
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      const callArg = mockAuditLogCreate.mock.calls[0][0] as {
        data: { notes: string }
      }
      expect(callArg.data.notes).toContain(DATE_FROM)
      expect(callArg.data.notes).toContain(DATE_TO)
      expect(callArg.data.notes).toContain(NEIGHBORHOOD_ID)
    })
  })

  // ─── AC6: PII discipline ───────────────────────────────────────────────────

  describe('AC6 — PII discipline (sensitive fields excluded)', () => {
    it('orders CSV does not contain paymob secrets', async () => {
      const orderWithSecrets = {
        ...sampleOrder,
        paymobTransactionId: 'txn_secret_123',
        paymentIntentToken: 'pi_token_secret',
        deliveryPhotoUrl: 'https://storage.example.com/photo.jpg',
      }
      mockOrderFindMany.mockResolvedValue([orderWithSecrets])

      const res = await request(app.getHttpServer())
        .get(`/api/v1/admin/export/orders?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      const body = res.body as { csv: string }
      expect(body.csv).not.toContain('txn_secret_123')
      expect(body.csv).not.toContain('pi_token_secret')
      expect(body.csv).not.toContain('https://storage.example.com')
    })

    it('orders CSV masks customer phone — shows only last 4 digits', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/admin/export/orders?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      const body = res.body as { csv: string }
      // +201012345678 → ******5678
      expect(body.csv).toContain('5678')
      expect(body.csv).not.toContain('+201012345678')
    })

    it('users CSV excludes fcmToken and trustedContactPhone', async () => {
      const userWithSensitive = {
        ...sampleUser,
        fcmToken: 'device-fcm-token-secret',
        trustedContactPhone: '+201099999999',
      }
      mockUserFindMany.mockResolvedValue([userWithSensitive])

      const res = await request(app.getHttpServer())
        .get(`/api/v1/admin/export/users?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      const body = res.body as { csv: string }
      expect(body.csv).not.toContain('device-fcm-token-secret')
      expect(body.csv).not.toContain('+201099999999')
    })

    it('users CSV masks phone number', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/admin/export/users?dateFrom=${DATE_FROM}&dateTo=${DATE_TO}`)
        .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
        .expect(HttpStatus.OK)

      const body = res.body as { csv: string }
      expect(body.csv).toContain('5432')
      expect(body.csv).not.toContain('+201098765432')
    })
  })
})
