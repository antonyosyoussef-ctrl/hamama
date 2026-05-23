import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')

/**
 * E2E Tests — Story 3.1: GPS Location Detection & Neighborhood Assignment
 *
 * All external dependencies are mocked:
 *   - firebase-admin: verifyIdToken (Customer + invalid token)
 *   - PrismaService: neighborhood.$queryRaw, neighborhood.findMany, customerAddress
 *
 * Covers:
 *   AC1 — GET /api/v1/neighborhoods/nearest?lat=X&lng=Y
 *     - 200 + { data: { id, displayNameAr, activeShopCount } } for GPS point inside a neighborhood
 *     - 404 + { code: NEIGHBORHOOD_NOT_FOUND } when point is outside all neighborhoods
 *     - 401 when no / invalid token
 *     - 400 when lat or lng param is missing
 *
 *   AC3 — GET /api/v1/neighborhoods
 *     - 200 + { data: Neighborhood[] } for authenticated customer
 *     - 401 when no / invalid token
 *
 *   AC2/AC4 — POST /api/v1/customers/me/addresses
 *     - 200 + { data: { saved: true } } for valid payload, isDefault=true
 *     - 200 + { data: { saved: true } } for valid payload, isDefault=false
 *     - 400 when neighborhoodId missing
 *     - 400 when lat/lng out of range
 *     - 401 when no / invalid token
 */

// ─── Token constants ──────────────────────────────────────────────────────────

const CUSTOMER_TOKEN = 'valid-customer-bearer-token'
const INVALID_TOKEN  = 'invalid-or-expired-token'
const CUSTOMER_UID   = 'customer-uuid-0001'

const NEIGHBORHOOD_ID   = '11111111-0000-0000-0000-000000000001'
const NEIGHBORHOOD_NAME = 'الزمالك'

// ─── Mock firebase-admin (before imports) ─────────────────────────────────────

jest.mock('firebase-admin', () => ({
  auth: () => ({
    verifyIdToken: jest.fn(async (token: string) => {
      if (token === CUSTOMER_TOKEN) {
        return {
          uid: CUSTOMER_UID,
          role: 'customer',
          neighborhoodId: '00000000-0000-0000-0000-000000000001',
        }
      }
      throw new Error('Firebase: ID token has expired.')
    }),
    revokeRefreshTokens: jest.fn(),
  }),
  apps: [{}],
  storage: () => ({}),
  messaging: () => ({}),
}))

// ─── Module imports (after mocks) ─────────────────────────────────────────────

import { NeighborhoodsController } from '../src/modules/neighborhoods/neighborhoods.controller'
import { NeighborhoodsService } from '../src/modules/neighborhoods/neighborhoods.service'
import { NeighborhoodsRepository } from '../src/modules/neighborhoods/neighborhoods.repository'
import { CustomersController } from '../src/modules/customers/customers.controller'
import { CustomersService } from '../src/modules/customers/customers.service'
import { FirebaseService } from '../src/firebase/firebase.service'
import { FirebaseAuthGuard } from '../src/common/guards/firebase-auth.guard'
import { CustomerGuard } from '../src/common/guards/customer.guard'
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter'
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor'

// ─── Service mocks ─────────────────────────────────────────────────────────────

const mockNeighborhoodRow = {
  id: NEIGHBORHOOD_ID,
  display_name_ar: NEIGHBORHOOD_NAME,
  active_shop_count: BigInt(5),
}

const mockPrismaService = {
  $queryRaw: jest.fn(),
  neighborhood: {
    findMany: jest.fn(),
  },
  customerAddress: {
    updateMany: jest.fn(),
    create: jest.fn(),
  },
  user: {
    findFirst: jest.fn(),
  },
  $transaction: jest.fn(),
}

// ─── Test suite ───────────────────────────────────────────────────────────────

describe('Story 3.1 — GPS Location Detection & Neighborhood Assignment E2E', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [NeighborhoodsController, CustomersController],
      providers: [
        NeighborhoodsService,
        NeighborhoodsRepository,
        CustomersService,
        FirebaseService,
        FirebaseAuthGuard,
        CustomerGuard,
        {
          provide: 'PrismaService',
          useValue: mockPrismaService,
        },
        // Make PrismaService injectable by its class token too
        ...([] as never[]),
      ],
    })
      .overrideProvider(NeighborhoodsRepository)
      .useValue({
        findNearest: jest.fn(),
        findAll: jest.fn(),
      })
      .overrideProvider(CustomersService)
      .useValue({
        saveAddress: jest.fn(),
      })
      .compile()

    app = moduleFixture.createNestApplication()
    app.setGlobalPrefix('api/v1')
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))
    app.useGlobalInterceptors(new TransformInterceptor())
    app.useGlobalFilters(new HttpExceptionFilter())
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  // ─── Helper: get service mocks ────────────────────────────────────────────

  function getRepoMock() {
    return app.get(NeighborhoodsRepository) as jest.Mocked<NeighborhoodsRepository>
  }

  function getCustomerServiceMock() {
    return app.get(CustomersService) as jest.Mocked<CustomersService>
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  // ─── AC1: GET /api/v1/neighborhoods/nearest ───────────────────────────────

  describe('AC1 — GET /api/v1/neighborhoods/nearest', () => {
    it('200 + neighborhood data when GPS point is within a neighborhood radius', async () => {
      getRepoMock().findNearest.mockResolvedValue({
        id: NEIGHBORHOOD_ID,
        displayNameAr: NEIGHBORHOOD_NAME,
        activeShopCount: 5,
      })

      const res = await request(app.getHttpServer())
        .get('/api/v1/neighborhoods/nearest?lat=30.0622&lng=31.2233')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body).toHaveProperty('data')
      expect(res.body.data).toMatchObject({
        id: NEIGHBORHOOD_ID,
        displayNameAr: NEIGHBORHOOD_NAME,
        activeShopCount: 5,
      })
    })

    it('200 + activeShopCount=0 when neighborhood has no active shops', async () => {
      getRepoMock().findNearest.mockResolvedValue({
        id: NEIGHBORHOOD_ID,
        displayNameAr: NEIGHBORHOOD_NAME,
        activeShopCount: 0,
      })

      const res = await request(app.getHttpServer())
        .get('/api/v1/neighborhoods/nearest?lat=30.0622&lng=31.2233')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body.data.activeShopCount).toBe(0)
    })

    it('404 + NEIGHBORHOOD_NOT_FOUND when point is outside all neighborhoods', async () => {
      getRepoMock().findNearest.mockResolvedValue(null)

      const res = await request(app.getHttpServer())
        .get('/api/v1/neighborhoods/nearest?lat=0.0&lng=0.0')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.NOT_FOUND)

      expect(res.body).toHaveProperty('code', 'NEIGHBORHOOD_NOT_FOUND')
    })

    it('401 when Authorization header is missing', async () => {
      return request(app.getHttpServer())
        .get('/api/v1/neighborhoods/nearest?lat=30.0622&lng=31.2233')
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('401 when token is invalid', async () => {
      return request(app.getHttpServer())
        .get('/api/v1/neighborhoods/nearest?lat=30.0622&lng=31.2233')
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('response is wrapped in { data: ... } by TransformInterceptor', async () => {
      getRepoMock().findNearest.mockResolvedValue({
        id: NEIGHBORHOOD_ID,
        displayNameAr: NEIGHBORHOOD_NAME,
        activeShopCount: 3,
      })

      const res = await request(app.getHttpServer())
        .get('/api/v1/neighborhoods/nearest?lat=30.0622&lng=31.2233')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(200)

      expect(res.body).toHaveProperty('data')
      expect(typeof res.body.data).toBe('object')
    })
  })

  // ─── AC3: GET /api/v1/neighborhoods ──────────────────────────────────────

  describe('AC3 — GET /api/v1/neighborhoods', () => {
    const mockNeighborhoods = [
      { id: NEIGHBORHOOD_ID, displayNameAr: NEIGHBORHOOD_NAME, activeShopCount: 5 },
      { id: '22222222-0000-0000-0000-000000000001', displayNameAr: 'مدينة نصر', activeShopCount: 12 },
    ]

    it('200 + array of neighborhoods for authenticated customer', async () => {
      getRepoMock().findAll.mockResolvedValue(
        mockNeighborhoods.map((n) => ({ ...n, radiusKm: 2.0, isActive: true })),
      )

      const res = await request(app.getHttpServer())
        .get('/api/v1/neighborhoods')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body).toHaveProperty('data')
      expect(Array.isArray(res.body.data)).toBe(true)
      expect(res.body.data).toHaveLength(2)
      expect(res.body.data[0]).toHaveProperty('displayNameAr')
    })

    it('200 + empty array when no neighborhoods exist', async () => {
      getRepoMock().findAll.mockResolvedValue([])

      const res = await request(app.getHttpServer())
        .get('/api/v1/neighborhoods')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body.data).toEqual([])
    })

    it('401 when Authorization header is missing', async () => {
      return request(app.getHttpServer())
        .get('/api/v1/neighborhoods')
        .expect(HttpStatus.UNAUTHORIZED)
    })
  })

  // ─── AC2/AC4: POST /api/v1/customers/me/addresses ────────────────────────

  describe('AC2/AC4 — POST /api/v1/customers/me/addresses', () => {
    const validPayload = {
      lat: 30.0622,
      lng: 31.2233,
      neighborhoodId: NEIGHBORHOOD_ID,
      isDefault: true,
    }

    it('200 + { saved: true } for valid payload with isDefault=true', async () => {
      getCustomerServiceMock().saveAddress.mockResolvedValue({ saved: true })

      const res = await request(app.getHttpServer())
        .post('/api/v1/customers/me/addresses')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send(validPayload)
        .expect(HttpStatus.OK)

      expect(res.body).toHaveProperty('data')
      expect(res.body.data).toMatchObject({ saved: true })
    })

    it('200 + { saved: true } for isDefault=false (no prior default clearing)', async () => {
      getCustomerServiceMock().saveAddress.mockResolvedValue({ saved: true })

      const res = await request(app.getHttpServer())
        .post('/api/v1/customers/me/addresses')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send({ ...validPayload, isDefault: false })
        .expect(HttpStatus.OK)

      expect(res.body.data.saved).toBe(true)
    })

    it('200 + { saved: true } with optional label field', async () => {
      getCustomerServiceMock().saveAddress.mockResolvedValue({ saved: true })

      const res = await request(app.getHttpServer())
        .post('/api/v1/customers/me/addresses')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send({ ...validPayload, label: 'المنزل' })
        .expect(HttpStatus.OK)

      expect(res.body.data.saved).toBe(true)
    })

    it('400 when neighborhoodId is missing', async () => {
      const { neighborhoodId: _omit, ...payloadWithoutNbh } = validPayload

      const res = await request(app.getHttpServer())
        .post('/api/v1/customers/me/addresses')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send(payloadWithoutNbh)
        .expect(HttpStatus.BAD_REQUEST)

      expect(res.body).toHaveProperty('statusCode', 400)
    })

    it('400 when lat is out of valid range (>90)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/customers/me/addresses')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send({ ...validPayload, lat: 91 })
        .expect(HttpStatus.BAD_REQUEST)

      expect(res.body).toHaveProperty('statusCode', 400)
    })

    it('400 when lng is out of valid range (<-180)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/customers/me/addresses')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send({ ...validPayload, lng: -181 })
        .expect(HttpStatus.BAD_REQUEST)

      expect(res.body).toHaveProperty('statusCode', 400)
    })

    it('401 when Authorization header is missing', async () => {
      return request(app.getHttpServer())
        .post('/api/v1/customers/me/addresses')
        .send(validPayload)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('401 when token is invalid', async () => {
      return request(app.getHttpServer())
        .post('/api/v1/customers/me/addresses')
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .send(validPayload)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('passes customer uid to service correctly', async () => {
      getCustomerServiceMock().saveAddress.mockResolvedValue({ saved: true })

      await request(app.getHttpServer())
        .post('/api/v1/customers/me/addresses')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send(validPayload)
        .expect(HttpStatus.OK)

      expect(getCustomerServiceMock().saveAddress).toHaveBeenCalledWith(
        CUSTOMER_UID,
        expect.objectContaining({ neighborhoodId: NEIGHBORHOOD_ID }),
      )
    })
  })
})
