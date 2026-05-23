/**
 * SmsService unit tests — Story 15-4
 *
 * Tests:
 *  AC1: Primary (Twilio) success → OtpDeliveryLog(twilio, delivered), no Sentry
 *  AC2: Primary fail, secondary (Vonage) success → both logs, Sentry warning
 *  AC3: Both fail → both logs failed, Sentry error
 *  AC4: OtpDeliveryLog write failure is swallowed (never throws)
 *  AC5: phoneHash is stored (not plaintext phone)
 */

import { SmsService } from './sms.service'
import { EncryptionService } from '../../common/encryption.service'

// ── Mocks ──────────────────────────────────────────────────────────────────────

jest.mock('@sentry/nestjs', () => ({
  captureMessage: jest.fn(),
}))

jest.mock('twilio', () => {
  return jest.fn().mockReturnValue({
    messages: {
      create: jest.fn(),
    },
  })
})

jest.mock('@vonage/server-sdk', () => ({
  Vonage: jest.fn().mockImplementation(() => ({
    sms: { send: jest.fn() },
  })),
}))

jest.mock('../../common/local-auth', () => ({
  isLocalMockAuthEnabled: jest.fn().mockReturnValue(false),
}))

import * as Sentry from '@sentry/nestjs'
import twilio from 'twilio'
import { Vonage } from '@vonage/server-sdk'

const TEST_KEY_HEX = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'

function makeEncryptionService(): EncryptionService {
  const enc = new EncryptionService()
  process.env['ENCRYPTION_KEY'] = TEST_KEY_HEX
  return enc
}

function makePrismaMock() {
  const createMock = jest.fn().mockResolvedValue({ id: 'log-1' })
  return {
    otpDeliveryLog: {
      create: createMock,
    },
    _createMock: createMock,
  }
}

function makeService(prismaMock: ReturnType<typeof makePrismaMock>, enc: EncryptionService) {
  return new SmsService(prismaMock as any, enc)
}

// Set required env vars to avoid "credentials not configured" errors
beforeAll(() => {
  process.env['TWILIO_ACCOUNT_SID'] = 'ACtest123'
  process.env['TWILIO_AUTH_TOKEN'] = 'test-token'
  process.env['TWILIO_PHONE_NUMBER'] = '+15005550006'
  process.env['VONAGE_API_KEY'] = 'vonage-key'
  process.env['VONAGE_API_SECRET'] = 'vonage-secret'
  process.env['ENCRYPTION_KEY'] = TEST_KEY_HEX
})

afterEach(() => {
  jest.clearAllMocks()
})

describe('SmsService — Story 15-4 OTP failover + audit log', () => {
  // ── AC1: Primary success ─────────────────────────────────────────────────────

  it('AC1: primary (Twilio) success → logs twilio/delivered, no Sentry alert', async () => {
    const enc = makeEncryptionService()
    const prismaMock = makePrismaMock()
    const service = makeService(prismaMock, enc)

    const twilioClient = (twilio as jest.MockedFunction<typeof twilio>)()
    ;(twilioClient.messages.create as jest.Mock).mockResolvedValue({ sid: 'SM123' })

    const result = await service.sendOtp('+201012345678', '123456')

    expect(result.success).toBe(true)
    expect(result.provider).toBe('twilio')

    // Give fire-and-forget a tick to execute
    await Promise.resolve()

    const logCall = prismaMock._createMock.mock.calls[0][0]
    expect(logCall.data.provider).toBe('twilio')
    expect(logCall.data.status).toBe('delivered')
    expect(logCall.data.phoneHash).toBeDefined()
    expect(logCall.data.phoneHash).not.toBe('+201012345678') // must be HMAC, not plaintext

    expect(Sentry.captureMessage).not.toHaveBeenCalled()
  })

  // ── AC2: Primary fail, secondary success ─────────────────────────────────────

  it('AC2: primary fails, secondary (Vonage) succeeds → failover log + Sentry warning', async () => {
    const enc = makeEncryptionService()
    const prismaMock = makePrismaMock()
    const service = makeService(prismaMock, enc)

    const twilioClient = (twilio as jest.MockedFunction<typeof twilio>)()
    ;(twilioClient.messages.create as jest.Mock).mockRejectedValue(new Error('Twilio down'))

    const vonageInstance = new (Vonage as jest.MockedClass<typeof Vonage>)({ apiKey: '', apiSecret: '' })
    ;(vonageInstance.sms.send as jest.Mock).mockResolvedValue({ messages: [{ status: '0' }] })

    const result = await service.sendOtp('+201012345678', '654321')

    expect(result.success).toBe(true)
    expect(result.provider).toBe('vonage')

    await Promise.resolve()

    // Two log rows: twilio failed + vonage delivered
    const calls = prismaMock._createMock.mock.calls
    expect(calls).toHaveLength(2)
    const [twilioLog, vonageLog] = calls.map((c: any[]) => c[0].data)
    expect(twilioLog.provider).toBe('twilio')
    expect(twilioLog.status).toBe('failed')
    expect(vonageLog.provider).toBe('vonage')
    expect(vonageLog.status).toBe('delivered')

    expect(Sentry.captureMessage).toHaveBeenCalledWith('SMS_FAILOVER_TO_SECONDARY', expect.objectContaining({ level: 'warning' }))
    expect(Sentry.captureMessage).not.toHaveBeenCalledWith('SMS_TOTAL_FAILURE', expect.anything())
  })

  // ── AC3: Both fail ────────────────────────────────────────────────────────────

  it('AC3: both providers fail → returns success=false, Sentry error fired', async () => {
    const enc = makeEncryptionService()
    const prismaMock = makePrismaMock()
    const service = makeService(prismaMock, enc)

    const twilioClient = (twilio as jest.MockedFunction<typeof twilio>)()
    ;(twilioClient.messages.create as jest.Mock).mockRejectedValue(new Error('Twilio down'))

    const vonageInstance = new (Vonage as jest.MockedClass<typeof Vonage>)({ apiKey: '', apiSecret: '' })
    ;(vonageInstance.sms.send as jest.Mock).mockRejectedValue(new Error('Vonage down'))

    const result = await service.sendOtp('+201099999999', '000000')

    expect(result.success).toBe(false)
    expect(result.error).toMatch(/Vonage down/)

    await Promise.resolve()

    expect(Sentry.captureMessage).toHaveBeenCalledWith('SMS_FAILOVER_TO_SECONDARY', expect.anything())
    expect(Sentry.captureMessage).toHaveBeenCalledWith('SMS_TOTAL_FAILURE', expect.objectContaining({ level: 'error' }))
  })

  // ── AC4: OtpDeliveryLog write failure is swallowed ────────────────────────────

  it('AC4: OtpDeliveryLog write failure does not throw or affect result', async () => {
    const enc = makeEncryptionService()
    const prismaMock = makePrismaMock()
    prismaMock._createMock.mockRejectedValue(new Error('DB unavailable'))
    const service = makeService(prismaMock, enc)

    const twilioClient = (twilio as jest.MockedFunction<typeof twilio>)()
    ;(twilioClient.messages.create as jest.Mock).mockResolvedValue({ sid: 'SM999' })

    await expect(service.sendOtp('+201011111111', '999999')).resolves.toEqual({
      success: true,
      provider: 'twilio',
    })
  })

  // ── AC5: phoneHash is HMAC, not plaintext ─────────────────────────────────────

  it('AC5: phoneHash stored is deterministic HMAC of the phone number', async () => {
    const enc = makeEncryptionService()
    const prismaMock = makePrismaMock()
    const service = makeService(prismaMock, enc)

    const twilioClient = (twilio as jest.MockedFunction<typeof twilio>)()
    ;(twilioClient.messages.create as jest.Mock).mockResolvedValue({ sid: 'SM777' })

    const phone = '+201055555555'
    await service.sendOtp(phone, '777777')
    await Promise.resolve()

    const logCall = prismaMock._createMock.mock.calls[0][0]
    const storedHash = logCall.data.phoneHash

    // HMAC should equal what EncryptionService.hmac() produces for same input
    const expectedHash = enc.hmac(phone)
    expect(storedHash).toBe(expectedHash)
    expect(storedHash).not.toBe(phone)
    expect(storedHash.length).toBeGreaterThan(20)
  })
})
