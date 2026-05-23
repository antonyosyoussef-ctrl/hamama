import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')
import { getQueueToken } from '@nestjs/bullmq'

/**
 * E2E Tests — Story 2.6: Privacy Consent & Data Deletion (NFR-02.7)
 *
 * All external dependencies are mocked:
 *   - firebase-admin: verifyIdToken + revokeRefreshTokens
 *   - PrismaService: user, dataDeletionRequest, auditLog, $transaction
 *   - BullMQ Queue: data-deletion queue (add method)
 *
 * Covers:
 *   AC1 — POST /api/v1/auth/consent
 *           - 200 + { data: { recorded: true } } for authenticated user
 *           - 404 when user not in DB
 *           - 401 when no / invalid token
 *           - Idempotent: second call still returns 200
 *
 *   AC2 — POST /api/v1/auth/delete-account
 *           - 200 + { data: { requested: true } } — revokes Firebase, creates records, enqueues job
 *           - 404 when user not in DB
 *           - 401 when no / invalid token
 *           - 200 (idempotent) when pending request already exists — no duplicate job
 *           - 200 even if Firebase revokeRefreshTokens throws (non-fatal)
 */

// ─── Token constants ─────────────────────────────────────────────────────────

const CUSTOMER_TOKEN  = 'valid-customer-bearer-token'
const DRIVER_TOKEN    = 'valid-driver-bearer-token'
const INVALID_TOKEN   = 'invalid-or-expired-token'

const CUSTOMER_UID = 'customer-uid-0001'
const DRIVER_UID   = 'driver-uid-0003'

// ─── Mock firebase-admin ──────────────────────────────────────────────────────

const mockRevokeRefreshTokens = jest.fn()

jest.mock('firebase-admin', () => ({
  auth: () => ({
    verifyIdToken: jest.fn(async (token: string) => {
      if (token === CUSTOMER_TOKEN) {
        return { uid: CUSTOMER_UID, role: 'customer', neighborhoodId: '00000000-0000-0000-0000-000000000001' }
      }
      if (token === DRIVER_TOKEN) {
        return { uid: DRIVER_UID, role: 'driver', neighborhoodId: '00000000-0000-0000-0000-000000000001' }
      }
      throw new Error('Firebase: ID token has expired.')
    }),
    revokeRefreshTokens: mockRevokeRefreshTokens,
  }),
  apps: [{}],
  storage: () => ({}),
  messaging: () => ({}),
}))

// ─── Module imports (after mocks) ─────────────────────────────────────────────

import { AuthController } from '../src/modules/auth/auth.controller'
import { AuthService } from '../src/modules/auth/auth.service'
import { FirebaseService } from '../src/firebase/firebase.service'
import { FirebaseAuthGuard } from '../src/common/guards/firebase-auth.guard'
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter'

// ─── Service mocks ────────────────────────────────────────────────────────────

const mockPrismaService = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  dataDeletionRequest: {
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  auditLog: {
    create: jest.fn(),
  },
  $transaction: jest.fn(),
}

const mockRedisService = {
  get: jest.fn(), set: jest.fn(), del: jest.fn(),
  exists: jest.fn().mockResolvedValue(false),
  incr: jest.fn(), expire: jest.fn(), ttl: jest.fn(),
}

const mockSmsService = { sendOtp: jest.fn() }

const mockDeletionQueue = { add: jest.fn() }

// ─── Shared test data ─────────────────────────────────────────────────────────

const customerUser = {
  id: CUSTOMER_UID,
  phone: '+201001234567',
  role: 'customer',
  neighborhoodId: '00000000-0000-0000-0000-000000000001',
}

const deletionRecord = {
  id: 'deletion-req-abc',
  userId: CUSTOMER_UID,
  status: 'pending',
}

// ─── App Factory ──────────────────────────────────────────────────────────────

async function createApp(): Promise<INestApplication> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    controllers: [AuthController],
    providers: [
      AuthService,
      FirebaseAuthGuard,
      FirebaseService,
      {
        provide: getQueueToken('data-deletion'),
        useValue: mockDeletionQueue,
      },
    ],
  })
    .overrideProvider(AuthService)
    .useFactory({
      factory: () =>
        new AuthService(
          mockRedisService as never,
          mockSmsService as never,
          mockPrismaService as never,
          mockDeletionQueue as never,
        ),
    })
    .overrideProvider(FirebaseService)
    .useValue({ verifyIdToken: (token: string) => require('firebase-admin').auth().verifyIdToken(token) })
    .compile()

  const app = moduleFixture.createNestApplication()
  app.setGlobalPrefix('api/v1')
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))
  app.useGlobalFilters(new HttpExceptionFilter())
  await app.init()
  return app
}

// ─── AC1 — POST /api/v1/auth/consent ─────────────────────────────────────────

describe('POST /api/v1/auth/consent (Story 2.6 — AC1)', () => {
  let app: INestApplication

  beforeAll(async () => { app = await createApp() })
  afterAll(async () => { await app.close() })

  beforeEach(() => {
    jest.clearAllMocks()
    mockRevokeRefreshTokens.mockResolvedValue(undefined)
    mockPrismaService.user.findUnique.mockResolvedValue(customerUser)
    mockPrismaService.user.update.mockResolvedValue({ ...customerUser, consentVersion: 'v1' })
  })

  it('should record consent and return { data: { recorded: true } } (customer)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/consent')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.OK)

    expect(res.body).toEqual({ data: { recorded: true } })
    expect(mockPrismaService.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: CUSTOMER_UID },
        data: expect.objectContaining({ consentVersion: 'v1' }),
      }),
    )
  })

  it('should record consent for a driver as well', async () => {
    mockPrismaService.user.findUnique.mockResolvedValue({
      ...customerUser,
      id: DRIVER_UID,
      role: 'driver',
    })
    mockPrismaService.user.update.mockResolvedValue({ id: DRIVER_UID, consentVersion: 'v1' })

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/consent')
      .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
      .expect(HttpStatus.OK)

    expect(res.body).toEqual({ data: { recorded: true } })
    expect(mockPrismaService.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: DRIVER_UID } }),
    )
  })

  it('should return 404 when the authenticated user is not found in DB', async () => {
    mockPrismaService.user.findUnique.mockResolvedValue(null)

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/consent')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.NOT_FOUND)

    expect(res.body).toMatchObject({ code: 'USER_NOT_FOUND' })
    expect(mockPrismaService.user.update).not.toHaveBeenCalled()
  })

  it('should return 401 when no Authorization header is provided', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/consent')
      .expect(HttpStatus.UNAUTHORIZED)

    expect(res.body).toMatchObject({ code: 'INVALID_TOKEN' })
    expect(mockPrismaService.user.update).not.toHaveBeenCalled()
  })

  it('should return 401 when an invalid bearer token is provided', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/consent')
      .set('Authorization', `Bearer ${INVALID_TOKEN}`)
      .expect(HttpStatus.UNAUTHORIZED)

    expect(res.body).toMatchObject({ code: 'INVALID_TOKEN' })
  })

  it('should be idempotent — second consent call still returns 200', async () => {
    // First call
    await request(app.getHttpServer())
      .post('/api/v1/auth/consent')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.OK)

    // Second call — consent_version overwrite is fine (last-write-wins)
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/consent')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.OK)

    expect(res.body).toEqual({ data: { recorded: true } })
  })
})

// ─── AC2 — POST /api/v1/auth/delete-account ──────────────────────────────────

describe('POST /api/v1/auth/delete-account (Story 2.6 — AC2 & AC3)', () => {
  let app: INestApplication

  beforeAll(async () => { app = await createApp() })
  afterAll(async () => { await app.close() })

  beforeEach(() => {
    jest.clearAllMocks()
    mockRevokeRefreshTokens.mockResolvedValue(undefined)
    mockPrismaService.user.findUnique.mockResolvedValue(customerUser)
    mockPrismaService.dataDeletionRequest.findFirst.mockResolvedValue(null) // no existing request
    mockPrismaService.$transaction.mockResolvedValue([deletionRecord, {}])
    mockDeletionQueue.add.mockResolvedValue({ id: 'job-001' })
  })

  it('should initiate data deletion and return { data: { requested: true } }', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/delete-account')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.OK)

    expect(res.body).toEqual({ data: { requested: true } })
  })

  it('should revoke Firebase refresh tokens immediately (AC2)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/delete-account')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.OK)

    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith(CUSTOMER_UID)
  })

  it('should enqueue a BullMQ job with a 72-hour delay (AC3)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/delete-account')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.OK)

    expect(mockDeletionQueue.add).toHaveBeenCalledWith(
      'anonymise-user-pii',
      { userId: CUSTOMER_UID, requestId: deletionRecord.id },
      expect.objectContaining({ delay: 72 * 60 * 60 * 1000 }),
    )
  })

  it('should return 200 and NOT enqueue duplicate job if pending request already exists (idempotency)', async () => {
    // Simulate existing pending request
    mockPrismaService.dataDeletionRequest.findFirst.mockResolvedValue(deletionRecord)

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/delete-account')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.OK)

    expect(res.body).toEqual({ data: { requested: true } })
    // No new DB records or BullMQ jobs should be created
    expect(mockPrismaService.$transaction).not.toHaveBeenCalled()
    expect(mockDeletionQueue.add).not.toHaveBeenCalled()
  })

  it('should return 200 even if Firebase revokeRefreshTokens fails (non-fatal, AC2)', async () => {
    mockRevokeRefreshTokens.mockRejectedValueOnce(new Error('Firebase offline'))

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/delete-account')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.OK)

    // BullMQ job still enqueued — PII will be deleted regardless
    expect(res.body).toEqual({ data: { requested: true } })
    expect(mockDeletionQueue.add).toHaveBeenCalledTimes(1)
  })

  it('should return 404 when the authenticated user is not found in DB', async () => {
    mockPrismaService.user.findUnique.mockResolvedValue(null)

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/delete-account')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.NOT_FOUND)

    expect(res.body).toMatchObject({ code: 'USER_NOT_FOUND' })
    expect(mockRevokeRefreshTokens).not.toHaveBeenCalled()
    expect(mockDeletionQueue.add).not.toHaveBeenCalled()
  })

  it('should return 401 when no Authorization header is provided', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/delete-account')
      .expect(HttpStatus.UNAUTHORIZED)

    expect(res.body).toMatchObject({ code: 'INVALID_TOKEN' })
    expect(mockDeletionQueue.add).not.toHaveBeenCalled()
  })

  it('should return 401 when an invalid bearer token is provided', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/delete-account')
      .set('Authorization', `Bearer ${INVALID_TOKEN}`)
      .expect(HttpStatus.UNAUTHORIZED)

    expect(res.body).toMatchObject({ code: 'INVALID_TOKEN' })
    expect(mockDeletionQueue.add).not.toHaveBeenCalled()
  })
})
