import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')

/**
 * E2E Tests — Story 3.2: Save Multiple Delivery Addresses
 *
 * All external dependencies are mocked:
 *   - firebase-admin: verifyIdToken (Customer + invalid token)
 *   - CustomersService: getAddresses, deleteAddress, saveAddress (mocked at service level)
 *
 * Covers:
 *   AC1 — GET /api/v1/customers/me/addresses
 *     - 200 + { data: CustomerAddress[] } for authenticated customer
 *     - 200 + { data: [] } when customer has no addresses
 *     - 401 when no / invalid token
 *
 *   AC3 — DELETE /api/v1/customers/me/addresses/:addressId
 *     - 200 + { data: { deleted: true } } when address exists and is owned
 *     - 404 + { code: ADDRESS_NOT_FOUND } when address doesn't exist or belongs to another customer
 *     - 400 when addressId is not a valid UUID
 *     - 401 when no / invalid token
 */

// ─── Token constants ──────────────────────────────────────────────────────────

const CUSTOMER_TOKEN = 'valid-customer-bearer-token-3-2'
const INVALID_TOKEN  = 'invalid-or-expired-token-3-2'
const CUSTOMER_UID   = 'customer-uuid-3002'
const ADDRESS_ID     = '22222222-2222-2222-2222-222222222222'
const NOT_OWNED_ID   = '33333333-3333-3333-3333-333333333333'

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

import { NotFoundException } from '@nestjs/common'
import { CustomersController } from '../src/modules/customers/customers.controller'
import { CustomersService } from '../src/modules/customers/customers.service'
import { FirebaseService } from '../src/firebase/firebase.service'
import { FirebaseAuthGuard } from '../src/common/guards/firebase-auth.guard'
import { CustomerGuard } from '../src/common/guards/customer.guard'
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter'
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor'

// ─── Sample data ──────────────────────────────────────────────────────────────

const SAMPLE_ADDRESS = {
  id: ADDRESS_ID,
  customerId: CUSTOMER_UID,
  neighborhoodId: '11111111-0000-0000-0000-000000000001',
  lat: 30.0622,
  lng: 31.2233,
  label: 'المنزل',
  isDefault: true,
  createdAt: '2025-01-01T10:00:00.000Z',
}

// ─── Test suite ───────────────────────────────────────────────────────────────

describe('Story 3.2 — Save Multiple Delivery Addresses E2E', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [CustomersController],
      providers: [
        CustomersService,
        FirebaseService,
        FirebaseAuthGuard,
        CustomerGuard,
      ],
    })
      .overrideProvider(CustomersService)
      .useValue({
        saveAddress: jest.fn(),
        getAddresses: jest.fn(),
        deleteAddress: jest.fn(),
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

  function getServiceMock() {
    return app.get(CustomersService) as jest.Mocked<CustomersService>
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  // ─── AC1: GET /api/v1/customers/me/addresses ──────────────────────────────

  describe('AC1 — GET /api/v1/customers/me/addresses', () => {
    it('200 + address list for authenticated customer', async () => {
      getServiceMock().getAddresses.mockResolvedValue([SAMPLE_ADDRESS])

      const res = await request(app.getHttpServer())
        .get('/api/v1/customers/me/addresses')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body).toHaveProperty('data')
      expect(Array.isArray(res.body.data)).toBe(true)
      expect(res.body.data).toHaveLength(1)
      expect(res.body.data[0]).toMatchObject({
        id: ADDRESS_ID,
        label: 'المنزل',
        isDefault: true,
      })
    })

    it('200 + empty array when customer has no addresses', async () => {
      getServiceMock().getAddresses.mockResolvedValue([])

      const res = await request(app.getHttpServer())
        .get('/api/v1/customers/me/addresses')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body.data).toEqual([])
    })

    it('200 + multiple addresses sorted default-first', async () => {
      const secondary = { ...SAMPLE_ADDRESS, id: NOT_OWNED_ID, isDefault: false, label: 'العمل' }
      getServiceMock().getAddresses.mockResolvedValue([SAMPLE_ADDRESS, secondary])

      const res = await request(app.getHttpServer())
        .get('/api/v1/customers/me/addresses')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body.data).toHaveLength(2)
      expect(res.body.data[0].isDefault).toBe(true)
    })

    it('401 when no Authorization header', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/customers/me/addresses')
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('401 when token is invalid', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/customers/me/addresses')
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('calls getAddresses with the authenticated customer uid', async () => {
      getServiceMock().getAddresses.mockResolvedValue([SAMPLE_ADDRESS])

      await request(app.getHttpServer())
        .get('/api/v1/customers/me/addresses')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(getServiceMock().getAddresses).toHaveBeenCalledWith(CUSTOMER_UID)
    })
  })

  // ─── AC3: DELETE /api/v1/customers/me/addresses/:addressId ───────────────

  describe('AC3 — DELETE /api/v1/customers/me/addresses/:addressId', () => {
    it('200 + { deleted: true } when address exists and is owned', async () => {
      getServiceMock().deleteAddress.mockResolvedValue({ deleted: true })

      const res = await request(app.getHttpServer())
        .delete(`/api/v1/customers/me/addresses/${ADDRESS_ID}`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body).toHaveProperty('data')
      expect(res.body.data).toEqual({ deleted: true })
    })

    it('404 + ADDRESS_NOT_FOUND when address does not exist', async () => {
      getServiceMock().deleteAddress.mockRejectedValue(
        new NotFoundException({ statusCode: 404, message: 'Address not found', code: 'ADDRESS_NOT_FOUND' }),
      )

      const res = await request(app.getHttpServer())
        .delete(`/api/v1/customers/me/addresses/${NOT_OWNED_ID}`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.NOT_FOUND)

      expect(res.body.code).toBe('ADDRESS_NOT_FOUND')
    })

    it('404 + ADDRESS_NOT_FOUND when address belongs to another customer', async () => {
      getServiceMock().deleteAddress.mockRejectedValue(
        new NotFoundException({ statusCode: 404, message: 'Address not found', code: 'ADDRESS_NOT_FOUND' }),
      )

      const res = await request(app.getHttpServer())
        .delete(`/api/v1/customers/me/addresses/${NOT_OWNED_ID}`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.NOT_FOUND)

      expect(res.body.code).toBe('ADDRESS_NOT_FOUND')
    })

    it('400 when addressId is not a valid UUID', async () => {
      await request(app.getHttpServer())
        .delete('/api/v1/customers/me/addresses/not-a-uuid')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('401 when no Authorization header', async () => {
      await request(app.getHttpServer())
        .delete(`/api/v1/customers/me/addresses/${ADDRESS_ID}`)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('401 when token is invalid', async () => {
      await request(app.getHttpServer())
        .delete(`/api/v1/customers/me/addresses/${ADDRESS_ID}`)
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('calls deleteAddress with uid and addressId', async () => {
      getServiceMock().deleteAddress.mockResolvedValue({ deleted: true })

      await request(app.getHttpServer())
        .delete(`/api/v1/customers/me/addresses/${ADDRESS_ID}`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(getServiceMock().deleteAddress).toHaveBeenCalledWith(CUSTOMER_UID, ADDRESS_ID)
    })
  })
})
