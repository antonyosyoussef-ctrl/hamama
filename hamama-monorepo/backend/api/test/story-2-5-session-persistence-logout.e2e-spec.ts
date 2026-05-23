import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')

/**
 * E2E Tests — Story 2.5: Session Persistence & Logout
 *
 * All external dependencies are mocked:
 *   - firebase-admin: verifyIdToken + revokeRefreshTokens
 *   - PrismaService: not required for logout endpoint
 *   - SmsService: not required for logout endpoint
 *   - RedisService: not required for logout endpoint
 *
 * Covers:
 *   AC2 — POST /api/v1/auth/logout
 *           - 200 + { data: { loggedOut: true } } for any valid authenticated token
 *           - 401 when no Authorization header
 *           - 401 when invalid / expired bearer token
 *           - 500 when Firebase revokeRefreshTokens throws
 *
 * Note on AC1 (session persistence) and AC3 (30-day expiry):
 *   These are client-side behaviors implemented in each app's _layout.tsx using
 *   Firebase's onAuthStateChanged and user.metadata.lastSignInTime.
 *   They are covered by the mobile component tests documented in test-summary.md.
 */

// ─── Token constants ─────────────────────────────────────────────────────────

const CUSTOMER_TOKEN = 'valid-customer-bearer-token'
const MERCHANT_TOKEN = 'valid-merchant-bearer-token'
const DRIVER_TOKEN = 'valid-driver-bearer-token'
const INVALID_TOKEN = 'invalid-or-expired-token'

const CUSTOMER_UID = 'customer-uid-0001'
const MERCHANT_UID = 'merchant-uid-0002'
const DRIVER_UID = 'driver-uid-0003'

// ─── Mock firebase-admin ──────────────────────────────────────────────────────

const mockRevokeRefreshTokens = jest.fn()

jest.mock('firebase-admin', () => ({
  auth: () => ({
    verifyIdToken: jest.fn(async (token: string) => {
      if (token === CUSTOMER_TOKEN) {
        return { uid: CUSTOMER_UID, role: 'customer', neighborhoodId: '00000000-0000-0000-0000-000000000001' }
      }
      if (token === MERCHANT_TOKEN) {
        return { uid: MERCHANT_UID, role: 'merchant', neighborhoodId: '00000000-0000-0000-0000-000000000001' }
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
  user: { findUnique: jest.fn(), create: jest.fn() },
}

const mockRedisService = {
  get: jest.fn(), set: jest.fn(), del: jest.fn(),
  exists: jest.fn().mockResolvedValue(false),
  incr: jest.fn(), expire: jest.fn(), ttl: jest.fn(),
}

const mockSmsService = { sendOtp: jest.fn() }

// ─── App Factory ──────────────────────────────────────────────────────────────

async function createApp(): Promise<INestApplication> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    controllers: [AuthController],
    providers: [
      AuthService,
      FirebaseAuthGuard,
      FirebaseService,
      {
        provide: 'PrismaService',
        useValue: mockPrismaService,
      },
    ],
  })
    .overrideProvider(AuthService)
    .useFactory({
      factory: () => {
        const svc = new AuthService(
          mockRedisService as never,
          mockSmsService as never,
          mockPrismaService as never,
        )
        return svc
      },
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

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('POST /api/v1/auth/logout (Story 2.5 — AC2)', () => {
  let app: INestApplication

  beforeAll(async () => {
    app = await createApp()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    jest.clearAllMocks()
    mockRevokeRefreshTokens.mockResolvedValue(undefined)
  })

  // ── Happy Paths ─────────────────────────────────────────────────────────────

  it('should logout a customer and return { data: { loggedOut: true } }', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.OK)

    expect(res.body).toEqual({ data: { loggedOut: true } })
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith(CUSTOMER_UID)
  })

  it('should logout a merchant and revoke their refresh tokens', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${MERCHANT_TOKEN}`)
      .expect(HttpStatus.OK)

    expect(res.body).toEqual({ data: { loggedOut: true } })
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith(MERCHANT_UID)
  })

  it('should logout a driver and revoke their refresh tokens', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
      .expect(HttpStatus.OK)

    expect(res.body).toEqual({ data: { loggedOut: true } })
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith(DRIVER_UID)
  })

  // ── Auth Guard ───────────────────────────────────────────────────────────────

  it('should return 401 when no Authorization header is provided', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .expect(HttpStatus.UNAUTHORIZED)

    expect(res.body).toMatchObject({
      code: 'INVALID_TOKEN',
    })
    expect(mockRevokeRefreshTokens).not.toHaveBeenCalled()
  })

  it('should return 401 when an invalid bearer token is provided', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${INVALID_TOKEN}`)
      .expect(HttpStatus.UNAUTHORIZED)

    expect(res.body).toMatchObject({
      code: 'INVALID_TOKEN',
    })
    expect(mockRevokeRefreshTokens).not.toHaveBeenCalled()
  })

  it('should return 401 when Authorization header has wrong format (no Bearer prefix)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', CUSTOMER_TOKEN) // missing "Bearer " prefix
      .expect(HttpStatus.UNAUTHORIZED)

    expect(res.body).toMatchObject({
      code: 'INVALID_TOKEN',
    })
    expect(mockRevokeRefreshTokens).not.toHaveBeenCalled()
  })

  // ── Error Handling ───────────────────────────────────────────────────────────

  it('should return 500 with LOGOUT_FAILED when Firebase revokeRefreshTokens throws', async () => {
    mockRevokeRefreshTokens.mockRejectedValueOnce(new Error('Firebase internal error'))

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.INTERNAL_SERVER_ERROR)

    expect(res.body).toMatchObject({
      code: 'LOGOUT_FAILED',
    })
  })

  // ── Idempotency ───────────────────────────────────────────────────────────────

  it('should handle duplicate logout calls gracefully (idempotent)', async () => {
    // First logout
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.OK)

    // Second logout (same token — Firebase validates at guard level)
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
      .expect(HttpStatus.OK)

    // Both calls should have invoked revokeRefreshTokens
    expect(mockRevokeRefreshTokens).toHaveBeenCalledTimes(2)
  })
})

/**
 * Mobile E2E Test Scenarios (documented — implemented via React Native Testing Library)
 *
 * AC1 — Session Persistence across App Restarts:
 *   SCENARIO: Customer app opens with valid Firebase session
 *     GIVEN: Firebase user object with lastSignInTime < 30 days ago
 *     WHEN: onAuthStateChanged fires with valid user
 *     THEN: router.replace('/(home)') is called
 *     AND: auth screens are not shown
 *
 *   SCENARIO: Customer app opens with no session (first launch or after logout)
 *     GIVEN: Firebase user object is null
 *     WHEN: onAuthStateChanged fires
 *     THEN: router.replace('/(auth)/login') is called
 *
 * AC2 — Two-tap Logout Flow:
 *   SCENARIO: User taps logout button
 *     GIVEN: User is on /(home)/profile screen
 *     WHEN: "تسجيل الخروج" button is tapped
 *     THEN: Alert.alert() is shown with title "تسجيل الخروج"
 *     AND: Two buttons are shown: "مش دلوقتي" (cancel) and "تسجيل الخروج" (destructive)
 *
 *   SCENARIO: User confirms logout
 *     GIVEN: Confirmation dialog is showing
 *     WHEN: "تسجيل الخروج" destructive button is tapped
 *     THEN: POST /api/v1/auth/logout is called with Bearer token
 *     AND: firebase.auth().signOut() is called
 *     AND: router.replace('/(auth)/login') is called
 *
 *   SCENARIO: User cancels logout
 *     GIVEN: Confirmation dialog is showing
 *     WHEN: "مش دلوقتي" cancel button is tapped
 *     THEN: Dialog closes, user stays on profile screen
 *     AND: No signOut or API calls are made
 *
 * AC3 — 30-Day Session Expiry:
 *   SCENARIO: Session has expired (> 30 days since last sign-in)
 *     GIVEN: Firebase user object with lastSignInTime = 31 days ago
 *     WHEN: onAuthStateChanged fires with user
 *     THEN: signOut(auth) is called to clear local session
 *     AND: router.replace('/(auth)/login') is called
 *     AND: User must re-authenticate via OTP
 */
