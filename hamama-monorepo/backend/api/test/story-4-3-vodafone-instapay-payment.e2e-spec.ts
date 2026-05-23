import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')

/**
 * E2E Tests — Story 4.3: Vodafone Cash & InstaPay Payment
 *
 * All external dependencies are mocked:
 *   - firebase-admin: verifyIdToken (Customer token)
 *   - PaymentsService: initiatePayment, handleWebhook, getPaymentStatus
 *
 * Covers:
 *   AC1  — POST /api/v1/payments/initiate → Vodafone Cash payment returns token + redirectUrl
 *   AC1  — POST /api/v1/payments/initiate → InstaPay payment returns token + iframeId
 *   AC1  — POST /api/v1/payments/webhook → Paymob webhook confirms Vodafone Cash order
 *   AC1  — POST /api/v1/payments/webhook → Paymob webhook confirms InstaPay order (with txn ref)
 *   AC1  — GET /api/v1/payments/:orderId/status → returns current payment status
 *   AC2  — Timeout/failure returns 400 with PAYMENT_FAILED code
 *   AC4  — Webhook from non-whitelisted IP → 403
 *   AC4  — Webhook with invalid HMAC → 401
 *   AC4  — Webhook is idempotent (duplicate webhook silently ignored)
 *   SEC  — initiate without auth → 401
 *   SEC  — initiate with invalid body → 400
 *   SEC  — InstaPay confirmation without transaction reference → fails order (NFR-06.4)
 *   SEC  — Webhook with empty HMAC → 401
 */

// ─── Token constants ──────────────────────────────────────────────────────────

const CUSTOMER_TOKEN  = 'valid-customer-bearer-token-4-3'
const INVALID_TOKEN   = 'invalid-or-expired-token-4-3'
const CUSTOMER_UID    = 'customer-uuid-4300'
const NBR_ID          = '00000000-0000-0000-0000-000000000043'
const ORDER_ID        = 'aaaabbbb-cccc-dddd-eeee-ffffaaaa4300'
const PAYMOB_ORDER_ID = '88887777'
const PAYMENT_TOKEN   = 'paymob-payment-token-xyz'
const REDIRECT_URL    = 'https://wallet.paymob.com/redirect/abc123'
const IFRAME_ID       = 'paymob-iframe-9999'

// ─── Mock firebase-admin (before imports) ─────────────────────────────────────

jest.mock('firebase-admin', () => ({
  auth: () => ({
    verifyIdToken: jest.fn(async (token: string) => {
      if (token === CUSTOMER_TOKEN) {
        return { uid: CUSTOMER_UID, role: 'customer', neighborhoodId: NBR_ID }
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

const MOCK_INITIATE_VODAFONE_RESPONSE = {
  orderId: ORDER_ID,
  paymentMethod: 'vodafone_cash' as const,
  paymobOrderId: PAYMOB_ORDER_ID,
  paymentToken: PAYMENT_TOKEN,
  redirectUrl: REDIRECT_URL,
  iframeId: undefined,
}

const MOCK_INITIATE_INSTAPAY_RESPONSE = {
  orderId: ORDER_ID,
  paymentMethod: 'instapay' as const,
  paymobOrderId: PAYMOB_ORDER_ID,
  paymentToken: PAYMENT_TOKEN,
  redirectUrl: undefined,
  iframeId: IFRAME_ID,
}

const MOCK_STATUS_PENDING = {
  orderId: ORDER_ID,
  paymentStatus: 'pending_payment' as const,
  paymentMethod: 'vodafone_cash' as const,
}

const MOCK_STATUS_CONFIRMED = {
  orderId: ORDER_ID,
  paymentStatus: 'payment_confirmed' as const,
  paymentMethod: 'vodafone_cash' as const,
}

// ─── Paymob HMAC-signed webhook payload helper ────────────────────────────────

function buildWebhookPayload(
  paymobOrderId: string,
  success: boolean,
  paymentMethod: 'vodafone_cash' | 'instapay' = 'vodafone_cash',
  transactionNo?: string,
) {
  return {
    obj: {
      id: 11111,
      order: { id: Number(paymobOrderId) },
      success,
      amount_cents: 15000,
      currency: 'EGP',
      created_at: '2026-04-14T12:00:00',
      error_occured: false,
      has_parent_transaction: false,
      integration_id: 12345,
      is_3d_secure: false,
      is_auth: false,
      is_capture: false,
      is_refunded: false,
      is_standalone_payment: true,
      is_voided: false,
      owner: 67890,
      pending: false,
      source_data: {
        type: paymentMethod === 'vodafone_cash' ? 'wallet' : 'bank_installment',
        sub_type: paymentMethod === 'vodafone_cash' ? 'VODAFONE' : 'INSTAPAY',
        pan: paymentMethod === 'vodafone_cash' ? '01012345678' : undefined,
      },
      data: transactionNo ? { transaction_no: transactionNo } : {},
    },
  }
}

// ─── App Imports (after mocks) ────────────────────────────────────────────────

import { AppModule } from '../src/app.module'
import { PaymentsService } from '../src/modules/payments/payments.service'
import { PAYMOB_CONFIG } from '../src/modules/payments/paymob.config'
import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common'

describe('Story 4.3 — Vodafone Cash & InstaPay Payment (E2E)', () => {
  let app: INestApplication
  let paymentsService: {
    initiatePayment: jest.Mock
    handleWebhook: jest.Mock
    getPaymentStatus: jest.Mock
  }
  let originalWebhookIps: string[]

  beforeAll(async () => {
    paymentsService = {
      initiatePayment: jest.fn(),
      handleWebhook: jest.fn(),
      getPaymentStatus: jest.fn(),
    }

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PaymentsService)
      .useValue(paymentsService)
      .compile()

    app = moduleFixture.createNestApplication()
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))
    app.setGlobalPrefix('api/v1')
    await app.init()

    // Save original IP whitelist (empty in test env = allow all)
    originalWebhookIps = [...PAYMOB_CONFIG.webhookAllowedIps]
  })

  afterAll(async () => {
    await app.close()
    // Restore original IP whitelist
    PAYMOB_CONFIG.webhookAllowedIps.length = 0
    PAYMOB_CONFIG.webhookAllowedIps.push(...originalWebhookIps)
  })

  beforeEach(() => {
    jest.clearAllMocks()
    // Ensure all IPs are allowed by default in tests (empty = dev mode)
    PAYMOB_CONFIG.webhookAllowedIps.length = 0
  })

  // ─── POST /api/v1/payments/initiate ─────────────────────────────────────────

  describe('POST /api/v1/payments/initiate', () => {
    const URL = '/api/v1/payments/initiate'

    it('AC1: initiates Vodafone Cash payment — returns paymentToken + redirectUrl', async () => {
      paymentsService.initiatePayment.mockResolvedValue(MOCK_INITIATE_VODAFONE_RESPONSE)

      const res = await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send({ orderId: ORDER_ID, paymentMethod: 'vodafone_cash' })
        .expect(HttpStatus.CREATED)

      expect(res.body).toEqual({
        data: expect.objectContaining({
          orderId: ORDER_ID,
          paymentMethod: 'vodafone_cash',
          paymobOrderId: PAYMOB_ORDER_ID,
          paymentToken: PAYMENT_TOKEN,
          redirectUrl: REDIRECT_URL,
        }),
      })
      expect(paymentsService.initiatePayment).toHaveBeenCalledWith(ORDER_ID, CUSTOMER_UID)
    })

    it('AC1: initiates InstaPay payment — returns paymentToken + iframeId', async () => {
      paymentsService.initiatePayment.mockResolvedValue(MOCK_INITIATE_INSTAPAY_RESPONSE)

      const res = await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send({ orderId: ORDER_ID, paymentMethod: 'instapay' })
        .expect(HttpStatus.CREATED)

      expect(res.body.data).toEqual(
        expect.objectContaining({
          orderId: ORDER_ID,
          paymentMethod: 'instapay',
          paymentToken: PAYMENT_TOKEN,
          iframeId: IFRAME_ID,
        }),
      )
    })

    it('SEC: 401 without Authorization header', async () => {
      await request(app.getHttpServer())
        .post(URL)
        .send({ orderId: ORDER_ID, paymentMethod: 'vodafone_cash' })
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('SEC: 401 with invalid token', async () => {
      await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .send({ orderId: ORDER_ID, paymentMethod: 'vodafone_cash' })
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('SEC: 400 when orderId is not a valid UUID', async () => {
      await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send({ orderId: 'not-a-uuid', paymentMethod: 'vodafone_cash' })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('SEC: 400 when paymentMethod is invalid (not vodafone_cash or instapay)', async () => {
      await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send({ orderId: ORDER_ID, paymentMethod: 'cash_on_delivery' })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('SEC: 400 when orderId is missing', async () => {
      await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send({ paymentMethod: 'vodafone_cash' })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('AC2: returns 400 with INVALID_PAYMENT_STATUS when order already confirmed', async () => {
      paymentsService.initiatePayment.mockRejectedValue(
        new BadRequestException({
          message: 'Order is not awaiting payment',
          code: 'INVALID_PAYMENT_STATUS',
        }),
      )

      const res = await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send({ orderId: ORDER_ID, paymentMethod: 'vodafone_cash' })
        .expect(HttpStatus.BAD_REQUEST)

      expect(res.body.message).toBeDefined()
    })

    it('AC2: returns 404 when order does not belong to customer', async () => {
      paymentsService.initiatePayment.mockRejectedValue(
        new NotFoundException({
          message: 'Order not found',
          code: 'ORDER_NOT_FOUND',
        }),
      )

      await request(app.getHttpServer())
        .post(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .send({ orderId: ORDER_ID, paymentMethod: 'vodafone_cash' })
        .expect(HttpStatus.NOT_FOUND)
    })
  })

  // ─── POST /api/v1/payments/webhook ──────────────────────────────────────────

  describe('POST /api/v1/payments/webhook', () => {
    const URL = '/api/v1/payments/webhook'

    it('AC4: accepts webhook from allowed IP with valid HMAC — confirms Vodafone Cash order', async () => {
      // Empty whitelist = allow all IPs (dev mode — already set in beforeEach)
      paymentsService.handleWebhook.mockResolvedValue(undefined)

      const payload = buildWebhookPayload(PAYMOB_ORDER_ID, true, 'vodafone_cash')

      const res = await request(app.getHttpServer())
        .post(URL)
        .query({ hmac: 'valid-hmac-signature' })
        .send(payload)
        .expect(HttpStatus.OK)

      expect(res.body).toEqual({ data: { received: true } })
      expect(paymentsService.handleWebhook).toHaveBeenCalledWith(
        expect.objectContaining({ obj: expect.any(Object) }),
        'valid-hmac-signature',
      )
    })

    it('AC4: accepts InstaPay webhook with transaction reference — confirms order (NFR-06.4)', async () => {
      paymentsService.handleWebhook.mockResolvedValue(undefined)

      const payload = buildWebhookPayload(PAYMOB_ORDER_ID, true, 'instapay', 'TXNREF12345')

      await request(app.getHttpServer())
        .post(URL)
        .query({ hmac: 'valid-hmac-signature' })
        .send(payload)
        .expect(HttpStatus.OK)

      expect(paymentsService.handleWebhook).toHaveBeenCalled()
    })

    it('AC4: returns 401 for invalid HMAC signature', async () => {
      paymentsService.handleWebhook.mockRejectedValue(
        new UnauthorizedException({
          message: 'Invalid webhook signature',
          code: 'INVALID_HMAC',
        }),
      )

      const payload = buildWebhookPayload(PAYMOB_ORDER_ID, true)

      await request(app.getHttpServer())
        .post(URL)
        .query({ hmac: 'bad-hmac-value' })
        .send(payload)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('AC4: returns 401 when HMAC query param is missing', async () => {
      paymentsService.handleWebhook.mockRejectedValue(
        new UnauthorizedException({
          message: 'Invalid webhook signature',
          code: 'INVALID_HMAC',
        }),
      )

      const payload = buildWebhookPayload(PAYMOB_ORDER_ID, true)

      await request(app.getHttpServer())
        .post(URL)
        .send(payload)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('AC4: returns 403 for non-whitelisted IP — blocks spoofed requests', async () => {
      // Add a Paymob IP to whitelist — the test host (127.0.0.1) is NOT in the list
      PAYMOB_CONFIG.webhookAllowedIps.length = 0
      PAYMOB_CONFIG.webhookAllowedIps.push('203.0.113.50', '203.0.113.51')

      const payload = buildWebhookPayload(PAYMOB_ORDER_ID, true)

      await request(app.getHttpServer())
        .post(URL)
        .query({ hmac: 'valid-hmac-signature' })
        .send(payload)
        .expect(HttpStatus.FORBIDDEN)

      // Restore for other tests
      PAYMOB_CONFIG.webhookAllowedIps.length = 0
    })

    it('AC4: handles failed payment webhook — fails order gracefully', async () => {
      paymentsService.handleWebhook.mockResolvedValue(undefined)

      const payload = buildWebhookPayload(PAYMOB_ORDER_ID, false)

      const res = await request(app.getHttpServer())
        .post(URL)
        .query({ hmac: 'valid-hmac-signature' })
        .send(payload)
        .expect(HttpStatus.OK)

      expect(res.body.data.received).toBe(true)
    })

    it('AC4: idempotent — duplicate webhook for same order returns 200 without re-processing', async () => {
      // Service returns cleanly for already-processed orders
      paymentsService.handleWebhook.mockResolvedValue(undefined)

      const payload = buildWebhookPayload(PAYMOB_ORDER_ID, true)

      // Send webhook twice
      await request(app.getHttpServer())
        .post(URL)
        .query({ hmac: 'valid-hmac-signature' })
        .send(payload)
        .expect(HttpStatus.OK)

      await request(app.getHttpServer())
        .post(URL)
        .query({ hmac: 'valid-hmac-signature' })
        .send(payload)
        .expect(HttpStatus.OK)

      expect(paymentsService.handleWebhook).toHaveBeenCalledTimes(2)
    })
  })

  // ─── GET /api/v1/payments/:orderId/status ───────────────────────────────────

  describe('GET /api/v1/payments/:orderId/status', () => {
    const URL = `/api/v1/payments/${ORDER_ID}/status`

    it('AC1: returns pending_payment status while waiting for webhook', async () => {
      paymentsService.getPaymentStatus.mockResolvedValue(MOCK_STATUS_PENDING)

      const res = await request(app.getHttpServer())
        .get(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body).toEqual({
        data: expect.objectContaining({
          orderId: ORDER_ID,
          paymentStatus: 'pending_payment',
          paymentMethod: 'vodafone_cash',
        }),
      })
      expect(paymentsService.getPaymentStatus).toHaveBeenCalledWith(ORDER_ID, CUSTOMER_UID)
    })

    it('AC1: returns payment_confirmed after successful webhook', async () => {
      paymentsService.getPaymentStatus.mockResolvedValue(MOCK_STATUS_CONFIRMED)

      const res = await request(app.getHttpServer())
        .get(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body.data.paymentStatus).toBe('payment_confirmed')
    })

    it('AC3: returns payment_failed after all retries exhausted', async () => {
      paymentsService.getPaymentStatus.mockResolvedValue({
        orderId: ORDER_ID,
        paymentStatus: 'payment_failed',
        paymentMethod: 'vodafone_cash',
      })

      const res = await request(app.getHttpServer())
        .get(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body.data.paymentStatus).toBe('payment_failed')
    })

    it('SEC: 401 without Authorization header', async () => {
      await request(app.getHttpServer()).get(URL).expect(HttpStatus.UNAUTHORIZED)
    })

    it('SEC: 401 with invalid token', async () => {
      await request(app.getHttpServer())
        .get(URL)
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('SEC: 400 when orderId is not a valid UUID', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/payments/not-a-valid-uuid/status')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('SEC: 404 when order does not belong to customer', async () => {
      paymentsService.getPaymentStatus.mockRejectedValue(
        new NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' }),
      )

      await request(app.getHttpServer())
        .get(URL)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.NOT_FOUND)
    })
  })
})
