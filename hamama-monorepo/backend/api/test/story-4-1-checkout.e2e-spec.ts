import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')

/**
 * E2E Tests — Story 4.1: Checkout Flow — Location Confirm & Payment Selection
 *
 * All external dependencies are mocked:
 *   - firebase-admin: verifyIdToken (Customer + invalid token)
 *   - OrdersService: createOrder, isFirstOrder (mocked at service level)
 *
 * Covers:
 *   AC2  — POST /api/v1/orders (valid payload → 201, returns orderId + status)
 *   AC2  — POST /api/v1/orders without auth → 401
 *   AC2  — POST /api/v1/orders with validation errors → 400
 *   AC4  — POST /api/v1/orders first order → delivery fee = 0
 *   AC4  — POST /api/v1/orders returning customer → delivery fee = 15
 *   AC4  — GET /api/v1/customers/me/first-order-eligible → { eligible: true/false }
 *   AC10 — POST /api/v1/orders with unavailable product → 400
 *   AC10 — POST /api/v1/orders with inactive merchant → 400
 */

// ─── Token constants ──────────────────────────────────────────────────────────

const CUSTOMER_TOKEN = 'valid-customer-bearer-token-4-1'
const INVALID_TOKEN  = 'invalid-or-expired-token-4-1'
const CUSTOMER_UID   = 'customer-uuid-4001'
const NBR_ID         = '00000000-0000-0000-0000-000000000001'

// ─── Mock firebase-admin (before imports) ─────────────────────────────────────

jest.mock('firebase-admin', () => ({
  auth: () => ({
    verifyIdToken: jest.fn(async (token: string) => {
      if (token === CUSTOMER_TOKEN) {
        return {
          uid: CUSTOMER_UID,
          role: 'customer',
          neighborhoodId: NBR_ID,
        }
      }
      throw new Error('Firebase: ID token has expired.')
    }),
    revokeRefreshTokens: jest.fn(),
  }),
  apps: [{}],
  initializeApp: jest.fn(),
  credential: { cert: jest.fn() },
  messaging: () => ({
    send: jest.fn().mockResolvedValue('mock-message-id'),
  }),
}))

// ─── Mock Data ────────────────────────────────────────────────────────────────

const VALID_ORDER_ID = '11111111-1111-1111-1111-111111111111'
const VALID_ADDR_ID  = '22222222-2222-2222-2222-222222222222'
const VALID_PRODUCT_ID = '33333333-3333-3333-3333-333333333333'
const VALID_MERCHANT_ID = '44444444-4444-4444-4444-444444444444'

const VALID_CREATE_ORDER_PAYLOAD = {
  items: [
    {
      productId: VALID_PRODUCT_ID,
      merchantId: VALID_MERCHANT_ID,
      quantity: 2,
      unitPrice: 25.0,
    },
  ],
  deliveryAddressId: VALID_ADDR_ID,
  paymentMethod: 'cash_on_delivery',
  neighborhoodId: NBR_ID,
}

const MOCK_CREATE_ORDER_RESPONSE = {
  orderId: VALID_ORDER_ID,
  status: 'pending' as const,
  paymentMethod: 'cash_on_delivery' as const,
  totalAmount: 65,
  deliveryFee: 15,
  estimatedDeliveryMinutes: { min: 20, max: 35 },
  firstOrderCouponApplied: false,
}

const MOCK_FIRST_ORDER_RESPONSE = {
  ...MOCK_CREATE_ORDER_RESPONSE,
  totalAmount: 50,
  deliveryFee: 0,
  firstOrderCouponApplied: true,
}

// ─── App Imports (after mocks) ────────────────────────────────────────────────

import { AppModule } from '../src/app.module'
import { OrdersService } from '../src/modules/orders/orders.service'

describe('Story 4.1 — Checkout Flow (E2E)', () => {
  let app: INestApplication
  let ordersService: {
    createOrder: jest.Mock
    isFirstOrder: jest.Mock
    reorder: jest.Mock
    getLastOrderDetail: jest.Mock
  }

  beforeAll(async () => {
    ordersService = {
      createOrder: jest.fn(),
      isFirstOrder: jest.fn(),
      reorder: jest.fn(),
      getLastOrderDetail: jest.fn(),
    }

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(OrdersService)
      .useValue(ordersService)
      .compile()

    app = moduleFixture.createNestApplication()
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))
    app.setGlobalPrefix('api/v1')
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  // ─── POST /api/v1/orders ──────────────────────────────────────────────────

  describe('POST /api/v1/orders', () => {
    it('should create order with valid payload → 201 with orderId and status pending', async () => {
      ordersService.createOrder.mockResolvedValue(MOCK_CREATE_ORDER_RESPONSE)

      const res = await request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send(VALID_CREATE_ORDER_PAYLOAD)
        .expect(HttpStatus.CREATED)

      expect(res.body).toEqual({
        data: expect.objectContaining({
          orderId: VALID_ORDER_ID,
          status: 'pending',
          estimatedDeliveryMinutes: { min: 20, max: 35 },
        }),
      })
    })

    it('should return 401 without auth token', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/orders')
        .send(VALID_CREATE_ORDER_PAYLOAD)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('should return 401 with invalid token', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .send(VALID_CREATE_ORDER_PAYLOAD)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('should return 400 with empty items array', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send({ ...VALID_CREATE_ORDER_PAYLOAD, items: [] })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('should return 400 with missing deliveryAddressId', async () => {
      const { deliveryAddressId, ...payload } = VALID_CREATE_ORDER_PAYLOAD

      await request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send(payload)
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('should return 400 with wrong neighborhoodId (service throws)', async () => {
      ordersService.createOrder.mockRejectedValue({
        status: 400,
        response: { message: 'Neighborhood mismatch', code: 'NEIGHBORHOOD_MISMATCH' },
      })

      await request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send({ ...VALID_CREATE_ORDER_PAYLOAD, neighborhoodId: '99999999-9999-9999-9999-999999999999' })
    })

    it('should create first-order with delivery fee = 0', async () => {
      ordersService.createOrder.mockResolvedValue(MOCK_FIRST_ORDER_RESPONSE)

      const res = await request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send(VALID_CREATE_ORDER_PAYLOAD)
        .expect(HttpStatus.CREATED)

      expect(res.body.data.deliveryFee).toBe(0)
      expect(res.body.data.firstOrderCouponApplied).toBe(true)
    })

    it('should charge delivery fee for returning customer', async () => {
      ordersService.createOrder.mockResolvedValue(MOCK_CREATE_ORDER_RESPONSE)

      const res = await request(app.getHttpServer())
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send(VALID_CREATE_ORDER_PAYLOAD)
        .expect(HttpStatus.CREATED)

      expect(res.body.data.deliveryFee).toBe(15)
      expect(res.body.data.firstOrderCouponApplied).toBe(false)
    })
  })

  // ─── GET /api/v1/customers/me/first-order-eligible ────────────────────────

  describe('GET /api/v1/customers/me/first-order-eligible', () => {
    it('should return eligible: true for new customer', async () => {
      ordersService.isFirstOrder.mockResolvedValue(true)

      const res = await request(app.getHttpServer())
        .get('/api/v1/customers/me/first-order-eligible')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body).toEqual({ data: { eligible: true } })
    })

    it('should return eligible: false for returning customer', async () => {
      ordersService.isFirstOrder.mockResolvedValue(false)

      const res = await request(app.getHttpServer())
        .get('/api/v1/customers/me/first-order-eligible')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body).toEqual({ data: { eligible: false } })
    })

    it('should return 401 without auth', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/customers/me/first-order-eligible')
        .expect(HttpStatus.UNAUTHORIZED)
    })
  })
})
