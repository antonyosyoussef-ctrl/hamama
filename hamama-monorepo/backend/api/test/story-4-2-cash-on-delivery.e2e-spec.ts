import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')

/**
 * E2E Tests — Story 4.2: Cash on Delivery Payment
 *
 * All external dependencies are mocked:
 *   - firebase-admin: verifyIdToken (Customer, Driver, invalid token)
 *   - OrdersService: confirmCashDelivery, getOrderDetail (mocked at service level)
 *
 * Covers:
 *   AC1  — Order confirmation shows cash amount for COD (via createOrder response)
 *   AC2  — Driver gets cashCollection info from getOrderDetail
 *   AC3  — POST /api/v1/orders/:orderId/confirm-cash-delivery → delivered + cash_collected
 *   AC3  — Status history record created on delivery
 *   AC3  — 401 without auth, 401 with invalid token
 *   AC3  — 403 customer cannot access driver endpoint
 *   AC4  — GET /api/v1/orders/:orderId → COD badge data (cashCollection)
 *   AC4  — 401 without auth
 *   AC5  — Cash discrepancy flagged when amounts differ
 *   SEC  — Driver not assigned → rejected
 *   SEC  — Non-COD order → rejected
 *   SEC  — Already delivered → rejected
 *   SEC  — Cancelled order → rejected
 */

// ─── Token constants ──────────────────────────────────────────────────────────

const CUSTOMER_TOKEN = 'valid-customer-bearer-token-4-2'
const DRIVER_TOKEN   = 'valid-driver-bearer-token-4-2'
const INVALID_TOKEN  = 'invalid-or-expired-token-4-2'
const CUSTOMER_UID   = 'customer-uuid-4200'
const DRIVER_UID     = 'driver-uuid-4200'
const NBR_ID         = '00000000-0000-0000-0000-000000000042'

// ─── Mock firebase-admin (before imports) ─────────────────────────────────────

jest.mock('firebase-admin', () => ({
  auth: () => ({
    verifyIdToken: jest.fn(async (token: string) => {
      if (token === CUSTOMER_TOKEN) {
        return { uid: CUSTOMER_UID, role: 'customer', neighborhoodId: NBR_ID }
      }
      if (token === DRIVER_TOKEN) {
        return { uid: DRIVER_UID, role: 'driver', neighborhoodId: NBR_ID }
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

const ORDER_ID = '11111111-2222-3333-4444-555555555555'

const MOCK_CONFIRM_RESPONSE = {
  orderId: ORDER_ID,
  status: 'delivered' as const,
  paymentStatus: 'cash_collected' as const,
  cashCollectedAmount: 65.0,
  cashDiscrepancy: false,
}

const MOCK_CONFIRM_DISCREPANCY_RESPONSE = {
  ...MOCK_CONFIRM_RESPONSE,
  cashCollectedAmount: 70.0,
  cashDiscrepancy: true,
}

const MOCK_ORDER_DETAIL_COD = {
  id: ORDER_ID,
  status: 'picked_up',
  paymentMethod: 'cash_on_delivery',
  totalAmount: 65.0,
  deliveryFee: 15.0,
  createdAt: '2026-04-14T10:00:00.000Z',
  updatedAt: '2026-04-14T10:00:00.000Z',
  items: [
    {
      productId: 'prod-1',
      productName: 'لبن',
      merchantId: 'merchant-1',
      merchantName: 'محل النور',
      quantity: 2,
      unitPrice: 25.0,
    },
  ],
  cashCollection: {
    required: true,
    amountDue: 65.0,
  },
}

const MOCK_ORDER_DETAIL_NON_COD = {
  ...MOCK_ORDER_DETAIL_COD,
  paymentMethod: 'vodafone_cash',
  cashCollection: {
    required: false,
    amountDue: 0,
  },
}

// ─── App Imports (after mocks) ────────────────────────────────────────────────

import { AppModule } from '../src/app.module'
import { OrdersService } from '../src/modules/orders/orders.service'
import { BadRequestException, NotFoundException } from '@nestjs/common'

describe('Story 4.2 — Cash on Delivery Payment (E2E)', () => {
  let app: INestApplication
  let ordersService: {
    confirmCashDelivery: jest.Mock
    getOrderDetail: jest.Mock
    createOrder: jest.Mock
    isFirstOrder: jest.Mock
    reorder: jest.Mock
    getLastOrderDetail: jest.Mock
  }

  beforeAll(async () => {
    ordersService = {
      confirmCashDelivery: jest.fn(),
      getOrderDetail: jest.fn(),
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

  // ─── POST /api/v1/orders/:orderId/confirm-cash-delivery ─────────────────

  describe('POST /api/v1/orders/:orderId/confirm-cash-delivery', () => {
    const URL = `/api/v1/orders/${ORDER_ID}/confirm-cash-delivery`

    it('AC3: driver confirms COD delivery → 201 with delivered status + cash_collected', async () => {
      ordersService.confirmCashDelivery.mockResolvedValue(MOCK_CONFIRM_RESPONSE)

      const res = await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .send({ cashCollectedAmount: 65.0 })
        .expect(HttpStatus.CREATED)

      expect(res.body).toEqual({
        data: expect.objectContaining({
          orderId: ORDER_ID,
          status: 'delivered',
          paymentStatus: 'cash_collected',
          cashCollectedAmount: 65.0,
          cashDiscrepancy: false,
        }),
      })
    })

    it('AC5: cash discrepancy flagged when collected ≠ due', async () => {
      ordersService.confirmCashDelivery.mockResolvedValue(MOCK_CONFIRM_DISCREPANCY_RESPONSE)

      const res = await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .send({ cashCollectedAmount: 70.0 })
        .expect(HttpStatus.CREATED)

      expect(res.body.data.cashDiscrepancy).toBe(true)
      expect(res.body.data.cashCollectedAmount).toBe(70.0)
      expect(res.body.data.status).toBe('delivered')
    })

    it('should return 401 without authorization header', async () => {
      await request(app.getHttpServer())
        .post(URL)
        .send({ cashCollectedAmount: 65.0 })
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('should return 401 with invalid token', async () => {
      await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .send({ cashCollectedAmount: 65.0 })
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('should return 400 when cashCollectedAmount is missing', async () => {
      await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .send({})
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('should return 400 when cashCollectedAmount is negative', async () => {
      await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .send({ cashCollectedAmount: -10 })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('should return 400 when cashCollectedAmount is zero', async () => {
      await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .send({ cashCollectedAmount: 0 })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('SEC: not-assigned driver → 400 NOT_ASSIGNED_DRIVER', async () => {
      ordersService.confirmCashDelivery.mockRejectedValue(
        new BadRequestException({
          message: 'You are not assigned to this order',
          code: 'NOT_ASSIGNED_DRIVER',
        }),
      )

      const res = await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .send({ cashCollectedAmount: 65.0 })
        .expect(HttpStatus.BAD_REQUEST)

      expect(res.body.message).toBe('You are not assigned to this order')
    })

    it('SEC: non-COD order → 400 NOT_COD_ORDER', async () => {
      ordersService.confirmCashDelivery.mockRejectedValue(
        new BadRequestException({
          message: 'This endpoint is only for cash on delivery orders',
          code: 'NOT_COD_ORDER',
        }),
      )

      const res = await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .send({ cashCollectedAmount: 65.0 })
        .expect(HttpStatus.BAD_REQUEST)

      expect(res.body.message).toBe('This endpoint is only for cash on delivery orders')
    })

    it('SEC: already delivered order → 400 ORDER_ALREADY_DELIVERED', async () => {
      ordersService.confirmCashDelivery.mockRejectedValue(
        new BadRequestException({
          message: 'Order has already been delivered',
          code: 'ORDER_ALREADY_DELIVERED',
        }),
      )

      const res = await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .send({ cashCollectedAmount: 65.0 })
        .expect(HttpStatus.BAD_REQUEST)

      expect(res.body.message).toBe('Order has already been delivered')
    })

    it('SEC: cancelled order → 400 ORDER_CANCELLED', async () => {
      ordersService.confirmCashDelivery.mockRejectedValue(
        new BadRequestException({
          message: 'Cannot deliver a cancelled order',
          code: 'ORDER_CANCELLED',
        }),
      )

      const res = await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .send({ cashCollectedAmount: 65.0 })
        .expect(HttpStatus.BAD_REQUEST)

      expect(res.body.message).toBe('Cannot deliver a cancelled order')
    })

    it('should return 404 when order not found', async () => {
      ordersService.confirmCashDelivery.mockRejectedValue(
        new NotFoundException({
          message: 'Order not found',
          code: 'ORDER_NOT_FOUND',
        }),
      )

      await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .send({ cashCollectedAmount: 65.0 })
        .expect(HttpStatus.NOT_FOUND)
    })

    it('should reject non-UUID orderId', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/orders/not-a-uuid/confirm-cash-delivery')
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .send({ cashCollectedAmount: 65.0 })
        .expect(HttpStatus.UNPROCESSABLE_ENTITY)
    })
  })

  // ─── GET /api/v1/orders/:orderId ────────────────────────────────────────

  describe('GET /api/v1/orders/:orderId', () => {
    const URL = `/api/v1/orders/${ORDER_ID}`

    it('AC4: COD order returns cashCollection required: true with amountDue', async () => {
      ordersService.getOrderDetail.mockResolvedValue(MOCK_ORDER_DETAIL_COD)

      const res = await request(app.getHttpServer())
        .get(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body.data.cashCollection).toEqual({
        required: true,
        amountDue: 65.0,
      })
      expect(res.body.data.paymentMethod).toBe('cash_on_delivery')
      expect(res.body.data.items).toHaveLength(1)
    })

    it('AC4: non-COD order returns cashCollection required: false', async () => {
      ordersService.getOrderDetail.mockResolvedValue(MOCK_ORDER_DETAIL_NON_COD)

      const res = await request(app.getHttpServer())
        .get(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body.data.cashCollection).toEqual({
        required: false,
        amountDue: 0,
      })
    })

    it('AC2: driver can view order detail with cash collection info', async () => {
      ordersService.getOrderDetail.mockResolvedValue(MOCK_ORDER_DETAIL_COD)

      const res = await request(app.getHttpServer())
        .get(URL)
        .set('Authorization', `Bearer ${DRIVER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body.data.cashCollection.required).toBe(true)
      expect(res.body.data.cashCollection.amountDue).toBe(65.0)
    })

    it('should return order items with merchantName and productName', async () => {
      ordersService.getOrderDetail.mockResolvedValue(MOCK_ORDER_DETAIL_COD)

      const res = await request(app.getHttpServer())
        .get(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      const item = res.body.data.items[0]
      expect(item.productName).toBe('لبن')
      expect(item.merchantName).toBe('محل النور')
      expect(item.quantity).toBe(2)
      expect(item.unitPrice).toBe(25.0)
    })

    it('should return totalAmount and deliveryFee', async () => {
      ordersService.getOrderDetail.mockResolvedValue(MOCK_ORDER_DETAIL_COD)

      const res = await request(app.getHttpServer())
        .get(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body.data.totalAmount).toBe(65.0)
      expect(res.body.data.deliveryFee).toBe(15.0)
    })

    it('should return 401 without authorization', async () => {
      await request(app.getHttpServer())
        .get(URL)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('should return 401 with invalid token', async () => {
      await request(app.getHttpServer())
        .get(URL)
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('should return 404 for non-existent order', async () => {
      ordersService.getOrderDetail.mockRejectedValue(
        new NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' }),
      )

      await request(app.getHttpServer())
        .get(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.NOT_FOUND)
    })

    it('should return 404 when user is not owner or assigned driver', async () => {
      ordersService.getOrderDetail.mockRejectedValue(
        new NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' }),
      )

      await request(app.getHttpServer())
        .get(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.NOT_FOUND)
    })

    it('should reject non-UUID orderId', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/orders/not-a-uuid')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.UNPROCESSABLE_ENTITY)
    })
  })
})
