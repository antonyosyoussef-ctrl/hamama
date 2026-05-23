/**
 * HMAC Validator Unit Tests — Story 4.3 Task 10.3
 *
 * Tests: valid/invalid signatures, constant-time comparison, edge cases.
 */
import * as crypto from 'crypto'
import { validatePaymobHmac } from '../utils/hmac-validator'

const PAYMOB_HMAC_SECRET = 'test-hmac-secret-for-testing'

// Mock PAYMOB_CONFIG as a module mock so we can control hmacSecret
jest.mock('../paymob.config', () => ({
  PAYMOB_CONFIG: {
    hmacSecret: 'test-hmac-secret-for-testing',
    baseUrl: 'https://accept.paymob.com/api',
    apiKey: '',
    vodafoneIntegrationId: '',
    instapayIntegrationId: '',
    iframeId: '',
    webhookAllowedIps: [],
    httpTimeoutMs: 3000,
    maxRetries: 3,
    retryBaseDelayMs: 1000,
    currency: 'EGP',
    authTokenTtlSeconds: 3600,
  },
}))

// Helper: build valid Paymob HMAC for a given payload
function buildValidHmac(payload: Record<string, unknown>): string {
  const obj = payload['obj'] as Record<string, unknown>
  const sourceData = obj['source_data'] as Record<string, unknown> | undefined
  const order = obj['order'] as Record<string, unknown> | undefined

  const hmacString = [
    obj['amount_cents'] ?? '',
    obj['created_at'] ?? '',
    obj['currency'] ?? '',
    obj['error_occured'] ?? '',
    obj['has_parent_transaction'] ?? '',
    obj['id'] ?? '',
    obj['integration_id'] ?? '',
    obj['is_3d_secure'] ?? '',
    obj['is_auth'] ?? '',
    obj['is_capture'] ?? '',
    obj['is_refunded'] ?? '',
    obj['is_standalone_payment'] ?? '',
    obj['is_voided'] ?? '',
    order?.['id'] ?? '',
    obj['owner'] ?? '',
    obj['pending'] ?? '',
    sourceData?.['pan'] ?? '',
    sourceData?.['sub_type'] ?? '',
    sourceData?.['type'] ?? '',
    obj['success'] ?? '',
  ].join('')

  return crypto.createHmac('sha512', PAYMOB_HMAC_SECRET).update(hmacString).digest('hex')
}

describe('validatePaymobHmac()', () => {
  const validPayload = {
    obj: {
      id: 11111,
      order: { id: 99999 },
      success: true,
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
      source_data: { type: 'wallet', sub_type: 'VODAFONE', pan: '01012345678' },
    },
  }

  beforeEach(() => {
    // PAYMOB_CONFIG is fully mocked via jest.mock at module level
    // hmacSecret is set to PAYMOB_HMAC_SECRET by default
  })

  afterEach(() => jest.restoreAllMocks())

  it('returns true for a valid HMAC signature', () => {
    const validHmac = buildValidHmac(validPayload)
    const result = validatePaymobHmac(validPayload, validHmac)
    expect(result).toBe(true)
  })

  it('returns false for a tampered HMAC signature', () => {
    const result = validatePaymobHmac(validPayload, 'deadbeef1234567890')
    expect(result).toBe(false)
  })

  it('returns false for an empty HMAC string', () => {
    const result = validatePaymobHmac(validPayload, '')
    expect(result).toBe(false)
  })

  it('returns false when payload has no obj field', () => {
    const result = validatePaymobHmac({}, 'any-hmac')
    expect(result).toBe(false)
  })

  it('returns false when HMAC secret is not configured', () => {
    // Temporarily clear hmacSecret to simulate missing config
    const config = jest.requireMock<{ PAYMOB_CONFIG: { hmacSecret: string } }>('../paymob.config').PAYMOB_CONFIG
    const originalSecret = config.hmacSecret
    config.hmacSecret = ''
    try {
      const validHmac = buildValidHmac(validPayload)
      const result = validatePaymobHmac(validPayload, validHmac)
      expect(result).toBe(false)
    } finally {
      config.hmacSecret = originalSecret
    }
  })

  it('uses constant-time comparison — returns false for different-length strings', () => {
    // If not constant-time, different-length buffers would throw; our impl returns false
    const result = validatePaymobHmac(validPayload, 'short')
    expect(result).toBe(false)
  })
})
