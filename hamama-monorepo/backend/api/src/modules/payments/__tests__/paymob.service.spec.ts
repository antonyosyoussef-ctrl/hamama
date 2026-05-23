/**
 * PaymobService Unit Tests — Story 4.3 Task 10.1
 *
 * Tests: auth token caching, order registration, payment key, timeout, retries.
 */
import { Test, TestingModule } from '@nestjs/testing'
import { PaymobService } from '../paymob.service'
import { PAYMOB_CONFIG } from '../paymob.config'

// Mock fetch globally
const mockFetch = jest.fn()
global.fetch = mockFetch

const originalPaymobMockMode = process.env['PAYMOB_MOCK_MODE']

describe('PaymobService', () => {
  let service: PaymobService

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PaymobService],
    }).compile()

    service = module.get<PaymobService>(PaymobService)
    mockFetch.mockReset()
    process.env['PAYMOB_MOCK_MODE'] = 'false'

    // Reset auth token cache between tests
    ;(service as unknown as { cachedAuthToken: null }).cachedAuthToken = null
    ;(service as unknown as { cachedAuthTokenExpiry: number }).cachedAuthTokenExpiry = 0
  })

  afterAll(() => {
    if (originalPaymobMockMode === undefined) {
      delete process.env['PAYMOB_MOCK_MODE']
    } else {
      process.env['PAYMOB_MOCK_MODE'] = originalPaymobMockMode
    }
  })

  // ─────────────────────────────────────────────────────────────────────────────
  // authenticate()
  // ─────────────────────────────────────────────────────────────────────────────

  describe('authenticate()', () => {
    it('calls Paymob auth endpoint and returns token', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ token: 'test-auth-token' }),
      })

      const token = await service.authenticate()

      expect(token).toBe('test-auth-token')
      expect(mockFetch).toHaveBeenCalledTimes(1)
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/auth/tokens'),
        expect.objectContaining({ method: 'POST' }),
      )
    })

    it('caches auth token for 1 hour and does not call API again', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ token: 'cached-token' }),
      })

      const token1 = await service.authenticate()
      const token2 = await service.authenticate()

      expect(token1).toBe('cached-token')
      expect(token2).toBe('cached-token')
      expect(mockFetch).toHaveBeenCalledTimes(1) // Only one API call
    })

    it('refreshes cached token after TTL expires', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ token: 'new-token' }),
      })

      // Force expiry
      ;(service as unknown as { cachedAuthToken: string }).cachedAuthToken = 'old-token'
      ;(service as unknown as { cachedAuthTokenExpiry: number }).cachedAuthTokenExpiry = Date.now() - 1000

      const token = await service.authenticate()

      expect(token).toBe('new-token')
      expect(mockFetch).toHaveBeenCalledTimes(1)
    })
  })

  // ─────────────────────────────────────────────────────────────────────────────
  // registerOrder()
  // ─────────────────────────────────────────────────────────────────────────────

  describe('registerOrder()', () => {
    it('registers order with Paymob and returns order ID', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 99999 }),
      })

      const paymobOrderId = await service.registerOrder('auth-token', 15000, 'order-uuid-123')

      expect(paymobOrderId).toBe(99999)
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/ecommerce/orders'),
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('15000'),
        }),
      )
    })

    it('includes merchant_order_id in request body', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 12345 }),
      })

      await service.registerOrder('auth-token', 5000, 'merchant-order-id-xyz')

      const callBody = JSON.parse(mockFetch.mock.calls[0][1].body)
      expect(callBody.merchant_order_id).toBe('merchant-order-id-xyz')
    })
  })

  // ─────────────────────────────────────────────────────────────────────────────
  // requestPaymentKey()
  // ─────────────────────────────────────────────────────────────────────────────

  describe('requestPaymentKey()', () => {
    it('returns payment token from Paymob', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ token: 'payment-key-token' }),
      })

      const billing = {
        first_name: 'Test',
        last_name: 'User',
        phone_number: '01000000000',
        email: 'test@hamama.app',
        apartment: 'N/A',
        floor: 'N/A',
        street: 'N/A',
        building: 'N/A',
        city: 'Cairo',
        state: 'Cairo',
        country: 'EG',
        postal_code: '00000',
      }

      const token = await service.requestPaymentKey('auth-token', 12345, 10000, 'integration-id', billing)

      expect(token).toBe('payment-key-token')
    })
  })

  // ─────────────────────────────────────────────────────────────────────────────
  // Timeout handling — NFR-06.3
  // ─────────────────────────────────────────────────────────────────────────────

  describe('3-second timeout handling (NFR-06.3)', () => {
    it('aborts request and throws after 3 seconds on timeout for single attempt', async () => {
      // Override config to 1ms timeout + 1 retry max so test completes instantly
      const origTimeout = PAYMOB_CONFIG.httpTimeoutMs
      const origRetries = PAYMOB_CONFIG.maxRetries
      PAYMOB_CONFIG.httpTimeoutMs = 1
      PAYMOB_CONFIG.maxRetries = 1

      mockFetch.mockImplementation((_url: string, options: { signal: AbortSignal }) => {
        return new Promise((_resolve, reject) => {
          options.signal.addEventListener('abort', () => {
            reject(new DOMException('The operation was aborted.', 'AbortError'))
          })
        })
      })

      await expect(service.authenticate()).rejects.toThrow()

      PAYMOB_CONFIG.httpTimeoutMs = origTimeout
      PAYMOB_CONFIG.maxRetries = origRetries
    })
  })

  // ─────────────────────────────────────────────────────────────────────────────
  // Retry logic — AC3
  // ─────────────────────────────────────────────────────────────────────────────

  describe('retry logic (max 3 retries, exponential backoff)', () => {
    it('retries up to 3 times on AbortError and then throws', async () => {
      // Speed up config: 1ms timeout, 1ms retry delay, 3 retries
      const origTimeout = PAYMOB_CONFIG.httpTimeoutMs
      const origDelay = PAYMOB_CONFIG.retryBaseDelayMs
      PAYMOB_CONFIG.httpTimeoutMs = 3000 // keep realistic — mock rejects immediately
      PAYMOB_CONFIG.retryBaseDelayMs = 1

      mockFetch.mockRejectedValue(
        Object.assign(new Error('fetch failed'), { name: 'AbortError' }),
      )

      await expect(service.authenticate()).rejects.toThrow()
      // 3 attempts total (1 initial + 2 retries with backoff)
      expect(mockFetch).toHaveBeenCalledTimes(3)

      PAYMOB_CONFIG.httpTimeoutMs = origTimeout
      PAYMOB_CONFIG.retryBaseDelayMs = origDelay
    })

    it('succeeds on second attempt after first fails', async () => {
      // Speed up delay so test completes fast
      const origDelay = PAYMOB_CONFIG.retryBaseDelayMs
      PAYMOB_CONFIG.retryBaseDelayMs = 1

      mockFetch
        .mockRejectedValueOnce(Object.assign(new Error('fetch failed'), { name: 'AbortError' }))
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ token: 'retry-success-token' }),
        })

      const token = await service.authenticate()
      expect(token).toBe('retry-success-token')
      expect(mockFetch).toHaveBeenCalledTimes(2)

      PAYMOB_CONFIG.retryBaseDelayMs = origDelay
    })
  })

  // ─────────────────────────────────────────────────────────────────────────────
  // getIntegrationId()
  // ─────────────────────────────────────────────────────────────────────────────

  describe('getIntegrationId()', () => {
    it('returns vodafone integration id for vodafone_cash', () => {
      const id = service.getIntegrationId('vodafone_cash')
      expect(typeof id).toBe('string')
    })

    it('returns instapay integration id for instapay', () => {
      const id = service.getIntegrationId('instapay')
      expect(typeof id).toBe('string')
    })
  })

  describe('local mock mode', () => {
    it('returns local payment values without calling Paymob', async () => {
      process.env['PAYMOB_MOCK_MODE'] = 'true'

      const billing = {
        first_name: 'Test',
        last_name: 'User',
        phone_number: '01000000000',
        email: 'test@hamama.app',
        apartment: 'N/A',
        floor: 'N/A',
        street: 'N/A',
        building: 'N/A',
        city: 'Cairo',
        state: 'Cairo',
        country: 'EG',
        postal_code: '00000',
      }

      const authToken = await service.authenticate()
      const paymobOrderId = await service.registerOrder(authToken, 1200, 'order-local')
      const paymentToken = await service.requestPaymentKey(authToken, paymobOrderId, 1200, '', billing)
      const redirectUrl = await service.initiateWalletPayment(paymentToken, '01000000000')
      const cardPayment = await service.requestCardPaymentToken('order-local-card', 1200, '', billing)

      expect(authToken).toBe('local-paymob-auth-token')
      expect(paymobOrderId).toBeGreaterThan(0)
      expect(paymentToken).toContain('local-paymob-payment-token')
      expect(redirectUrl).toContain('/api/v1/payments/local-wallet-return')
      expect(cardPayment.iframeUrl).toContain('data:text/html')
      expect(mockFetch).not.toHaveBeenCalled()
    })
  })
})
