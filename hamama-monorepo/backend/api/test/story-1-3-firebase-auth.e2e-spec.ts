import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, Controller, Get, UseGuards } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor'
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter'
import { FirebaseService } from '../src/firebase/firebase.service'
import { FirebaseModule } from '../src/firebase/firebase.module'
import { CustomerGuard } from '../src/common/guards/customer.guard'
import { MerchantGuard } from '../src/common/guards/merchant.guard'
import { DriverGuard } from '../src/common/guards/driver.guard'
import { AdminGuard } from '../src/common/guards/admin.guard'
import { PrismaService } from '../src/prisma/prisma.service'
import { CurrentUser, type CurrentUserPayload } from '../src/common/decorators/current-user.decorator'

/**
 * E2E Tests — Story 1.3: Firebase Auth Integration & Role Guards
 *
 * AC1 — Firebase Token Verification:
 *   - Protected endpoints return 401 when no token
 *   - Protected endpoints return 401 when token is invalid
 *   - Valid token allows access and sets request.user
 *
 * AC2 — Role Guards:
 *   - CustomerGuard rejects non-customer tokens with 403
 *   - MerchantGuard rejects non-merchant tokens with 403
 *   - DriverGuard rejects non-driver tokens with 403
 *   - AdminGuard rejects non-admin tokens with 403
 *   - Each guard allows its respective role
 *
 * AC3 — Response Format:
 *   - Success responses wrapped as { data: T }
 *   - Error responses structured as { statusCode, message, code, timestamp }
 *   - Timestamp is ISO 8601 format
 *
 * AC4 — CurrentUser Decorator:
 *   - uid, role, neighborhoodId correctly extracted for use in controllers
 */

// ─── Inline test controllers (not registered in production AppModule) ─────────

@Controller('test-customer')
@UseGuards(CustomerGuard)
class TestCustomerController {
  @Get()
  profile(@CurrentUser() user: CurrentUserPayload): CurrentUserPayload {
    return user
  }
}

@Controller('test-merchant')
@UseGuards(MerchantGuard)
class TestMerchantController {
  @Get()
  profile(): { ok: boolean } {
    return { ok: true }
  }
}

@Controller('test-driver')
@UseGuards(DriverGuard)
class TestDriverController {
  @Get()
  profile(): { ok: boolean } {
    return { ok: true }
  }
}

@Controller('test-admin')
@UseGuards(AdminGuard)
class TestAdminController {
  @Get()
  profile(): { ok: boolean } {
    return { ok: true }
  }
}

// ─── Mock Firebase Admin SDK ─────────────────────────────────────────────────

type MockDecodedToken = {
  uid: string
  role: string
  neighborhoodId: string
}

const VALID_CUSTOMER_TOKEN = 'valid-customer-token'
const VALID_MERCHANT_TOKEN = 'valid-merchant-token'
const VALID_DRIVER_TOKEN = 'valid-driver-token'
const VALID_ADMIN_TOKEN = 'valid-admin-token'
const INVALID_TOKEN = 'invalid-expired-token'

const MOCK_DECODED_TOKENS: Record<string, MockDecodedToken> = {
  [VALID_CUSTOMER_TOKEN]: {
    uid: 'customer-uid-001',
    role: 'customer',
    neighborhoodId: 'hood-uuid-001',
  },
  [VALID_MERCHANT_TOKEN]: {
    uid: 'merchant-uid-001',
    role: 'merchant',
    neighborhoodId: 'hood-uuid-001',
  },
  [VALID_DRIVER_TOKEN]: {
    uid: 'driver-uid-001',
    role: 'driver',
    neighborhoodId: 'hood-uuid-001',
  },
  [VALID_ADMIN_TOKEN]: {
    uid: 'admin-uid-001',
    role: 'admin',
    neighborhoodId: 'hood-uuid-001',
  },
}

// ─── Test Setup ───────────────────────────────────────────────────────────────

describe('Story 1.3 — Firebase Auth & Role Guards E2E', () => {
  let app: INestApplication

  const mockVerifyIdToken = jest.fn().mockImplementation(async (token: string) => {
    const decoded = MOCK_DECODED_TOKENS[token]
    if (!decoded) {
      throw new Error('Firebase ID token has expired or is invalid.')
    }
    return decoded
  })

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [FirebaseModule],
      controllers: [
        TestCustomerController,
        TestMerchantController,
        TestDriverController,
        TestAdminController,
      ],
      providers: [PrismaService], // Required by MerchantGuard (Story 2.4 — is_active check)
    })
      .overrideProvider(FirebaseService)
      .useValue({
        onModuleInit: jest.fn(),
        verifyIdToken: mockVerifyIdToken,
      })
      // Story 2.4: MerchantGuard now checks is_active via PrismaService
      // Mock PrismaService to return active merchant for test merchant token
      .overrideProvider(PrismaService)
      .useValue({
        merchant: {
          findFirst: jest.fn().mockResolvedValue({ isActive: true }),
        },
      })
      .compile()

    app = moduleFixture.createNestApplication()
    app.setGlobalPrefix('api/v1')
    app.useGlobalInterceptors(new TransformInterceptor())
    app.useGlobalFilters(new HttpExceptionFilter())
    await app.init()
  }, 30000)

  afterAll(async () => {
    jest.clearAllMocks()
    await app.close()
  })

  // ─── AC1: Firebase Token Verification ─────────────────────────────────────

  describe('AC1 — Firebase Token Verification', () => {
    it('returns 401 when Authorization header is missing', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-customer')
        .expect(HttpStatus.UNAUTHORIZED)

      expect(res.body.statusCode).toBe(401)
      expect(res.body.code).toBe('INVALID_TOKEN')
    })

    it('returns 401 when token is not Bearer format', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-customer')
        .set('Authorization', 'Basic some-invalid-token')
        .expect(HttpStatus.UNAUTHORIZED)

      expect(res.body.statusCode).toBe(401)
      expect(res.body.code).toBe('INVALID_TOKEN')
    })

    it('returns 401 when Bearer token is invalid or expired', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-customer')
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .expect(HttpStatus.UNAUTHORIZED)

      expect(res.body.statusCode).toBe(401)
      expect(res.body.code).toBe('INVALID_TOKEN')
      expect(res.body.message).toBe('Unauthorized')
    })

    it('returns 200 when a valid customer token is provided', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-customer')
        .set('Authorization', `Bearer ${VALID_CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body).toHaveProperty('data')
    })

    it('401 error response contains ISO 8601 timestamp', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-customer')
        .expect(HttpStatus.UNAUTHORIZED)

      expect(typeof res.body.timestamp).toBe('string')
      const parsed = new Date(res.body.timestamp as string)
      expect(parsed.toISOString()).toBe(res.body.timestamp)
    })
  })

  // ─── AC2: Role Guards ──────────────────────────────────────────────────────

  describe('AC2 — Role Guards', () => {
    describe('CustomerGuard', () => {
      it('allows access for customer role (200)', async () => {
        await request(app.getHttpServer())
          .get('/api/v1/test-customer')
          .set('Authorization', `Bearer ${VALID_CUSTOMER_TOKEN}`)
          .expect(HttpStatus.OK)
      })

      it('rejects merchant token with 403 FORBIDDEN', async () => {
        const res = await request(app.getHttpServer())
          .get('/api/v1/test-customer')
          .set('Authorization', `Bearer ${VALID_MERCHANT_TOKEN}`)
          .expect(HttpStatus.FORBIDDEN)

        expect(res.body.statusCode).toBe(403)
        expect(res.body.code).toBe('FORBIDDEN')
      })

      it('rejects driver token with 403', async () => {
        await request(app.getHttpServer())
          .get('/api/v1/test-customer')
          .set('Authorization', `Bearer ${VALID_DRIVER_TOKEN}`)
          .expect(HttpStatus.FORBIDDEN)
      })

      it('rejects admin token with 403', async () => {
        await request(app.getHttpServer())
          .get('/api/v1/test-customer')
          .set('Authorization', `Bearer ${VALID_ADMIN_TOKEN}`)
          .expect(HttpStatus.FORBIDDEN)
      })
    })

    describe('MerchantGuard', () => {
      it('allows access for merchant role (200)', async () => {
        await request(app.getHttpServer())
          .get('/api/v1/test-merchant')
          .set('Authorization', `Bearer ${VALID_MERCHANT_TOKEN}`)
          .expect(HttpStatus.OK)
      })

      it('rejects customer token with 403', async () => {
        const res = await request(app.getHttpServer())
          .get('/api/v1/test-merchant')
          .set('Authorization', `Bearer ${VALID_CUSTOMER_TOKEN}`)
          .expect(HttpStatus.FORBIDDEN)

        expect(res.body.code).toBe('FORBIDDEN')
      })

      it('rejects driver token with 403', async () => {
        await request(app.getHttpServer())
          .get('/api/v1/test-merchant')
          .set('Authorization', `Bearer ${VALID_DRIVER_TOKEN}`)
          .expect(HttpStatus.FORBIDDEN)
      })
    })

    describe('DriverGuard', () => {
      it('allows access for driver role (200)', async () => {
        await request(app.getHttpServer())
          .get('/api/v1/test-driver')
          .set('Authorization', `Bearer ${VALID_DRIVER_TOKEN}`)
          .expect(HttpStatus.OK)
      })

      it('rejects non-driver tokens with 403', async () => {
        const res = await request(app.getHttpServer())
          .get('/api/v1/test-driver')
          .set('Authorization', `Bearer ${VALID_CUSTOMER_TOKEN}`)
          .expect(HttpStatus.FORBIDDEN)

        expect(res.body.code).toBe('FORBIDDEN')
      })
    })

    describe('AdminGuard', () => {
      it('allows access for admin role (200)', async () => {
        await request(app.getHttpServer())
          .get('/api/v1/test-admin')
          .set('Authorization', `Bearer ${VALID_ADMIN_TOKEN}`)
          .expect(HttpStatus.OK)
      })

      it('rejects customer token with 403', async () => {
        const res = await request(app.getHttpServer())
          .get('/api/v1/test-admin')
          .set('Authorization', `Bearer ${VALID_CUSTOMER_TOKEN}`)
          .expect(HttpStatus.FORBIDDEN)

        expect(res.body.code).toBe('FORBIDDEN')
      })

      it('rejects merchant token with 403', async () => {
        await request(app.getHttpServer())
          .get('/api/v1/test-admin')
          .set('Authorization', `Bearer ${VALID_MERCHANT_TOKEN}`)
          .expect(HttpStatus.FORBIDDEN)
      })
    })
  })

  // ─── AC3: Response Format ──────────────────────────────────────────────────

  describe('AC3 — Response Format', () => {
    it('success response is wrapped as { data: T } — never raw object', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-customer')
        .set('Authorization', `Bearer ${VALID_CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body).toHaveProperty('data')
      expect(res.body).not.toHaveProperty('uid') // not raw object
    })

    it('error response contains statusCode, message, code, timestamp fields', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-customer')
        .expect(HttpStatus.UNAUTHORIZED)

      const keys = Object.keys(res.body).sort()
      expect(keys).toContain('statusCode')
      expect(keys).toContain('message')
      expect(keys).toContain('code')
      expect(keys).toContain('timestamp')
    })

    it('error response timestamp is ISO 8601', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-customer')
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .expect(HttpStatus.UNAUTHORIZED)

      const parsed = new Date(res.body.timestamp as string)
      expect(parsed.toISOString()).toBe(res.body.timestamp)
    })

    it('403 forbidden response has structured error format', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-customer')
        .set('Authorization', `Bearer ${VALID_MERCHANT_TOKEN}`)
        .expect(HttpStatus.FORBIDDEN)

      expect(res.body.statusCode).toBe(403)
      expect(res.body.message).toBe('Forbidden')
      expect(res.body.code).toBe('FORBIDDEN')
      expect(typeof res.body.timestamp).toBe('string')
    })
  })

  // ─── AC4: CurrentUser Decorator ───────────────────────────────────────────

  describe('AC4 — CurrentUser Decorator', () => {
    it('extracts uid from validated token', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-customer')
        .set('Authorization', `Bearer ${VALID_CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      const user = res.body.data as CurrentUserPayload
      expect(user.uid).toBe('customer-uid-001')
    })

    it('extracts role from validated token', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-customer')
        .set('Authorization', `Bearer ${VALID_CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      const user = res.body.data as CurrentUserPayload
      expect(user.role).toBe('customer')
    })

    it('extracts neighborhoodId from validated token', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-customer')
        .set('Authorization', `Bearer ${VALID_CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      const user = res.body.data as CurrentUserPayload
      expect(user.neighborhoodId).toBe('hood-uuid-001')
    })

    it('uid, role, and neighborhoodId are all present in response', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-customer')
        .set('Authorization', `Bearer ${VALID_CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      const user = res.body.data as CurrentUserPayload
      expect(user).toHaveProperty('uid')
      expect(user).toHaveProperty('role')
      expect(user).toHaveProperty('neighborhoodId')
    })
  })
})
