import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')

// ─── Mock ESM-only packages BEFORE module imports ─────────────────────────────
// @vonage/server-sdk uses node-fetch v3 (ESM-only) which breaks Jest's CommonJS
// transform. Mock the entire sms.service to prevent loading those packages.
jest.mock('../src/modules/sms/sms.service', () => ({
  SmsService: jest.fn().mockImplementation(() => ({
    sendOtp: jest.fn(async () => ({ success: true, provider: 'twilio' })),
  })),
}))

import { AuthController } from '../src/modules/auth/auth.controller'
import { AuthService } from '../src/modules/auth/auth.service'
import { RedisService } from '../src/modules/redis/redis.service'
import { SmsService } from '../src/modules/sms/sms.service'
import { PrismaService } from '../src/prisma/prisma.service'

/**
 * E2E Tests — Story 2.1: OTP Phone Registration
 *
 * All external dependencies are mocked:
 *   - RedisService: in-memory Map, so no Redis instance needed
 *   - SmsService: mock that always succeeds (or can be configured to fail)
 *   - PrismaService: mock that returns predictable user objects
 *   - firebase-admin: mock that returns a static custom token string
 *
 * Covers:
 *   AC1 — POST /api/v1/auth/otp/send (valid phone, invalid phone, lockout check)
 *   AC2 — POST /api/v1/auth/otp/verify-and-register (happy path, existing user, wrong OTP)
 *   AC3 — Lockout after 5 failed attempts → 429
 *   AC4 — SMS failover (mocked via SmsService mock returning vonage)
 */

// ─── In-memory Redis mock ─────────────────────────────────────────────────────

const redisStore = new Map<string, { value: string; expiresAt: number }>()

const mockRedisService = {
  set: jest.fn(async (key: string, value: string, ttl: number) => {
    redisStore.set(key, { value, expiresAt: Date.now() + ttl * 1000 })
  }),
  get: jest.fn(async (key: string) => {
    const entry = redisStore.get(key)
    if (!entry) return null
    if (Date.now() > entry.expiresAt) {
      redisStore.delete(key)
      return null
    }
    return entry.value
  }),
  del: jest.fn(async (key: string) => {
    redisStore.delete(key)
  }),
  incr: jest.fn(async (key: string) => {
    const entry = redisStore.get(key)
    const current = entry ? parseInt(entry.value, 10) : 0
    const next = current + 1
    redisStore.set(key, {
      value: String(next),
      expiresAt: entry?.expiresAt ?? Date.now() + 300_000,
    })
    return next
  }),
  expire: jest.fn(async (key: string, ttl: number) => {
    const entry = redisStore.get(key)
    if (entry) {
      redisStore.set(key, { value: entry.value, expiresAt: Date.now() + ttl * 1000 })
    }
  }),
  exists: jest.fn(async (key: string) => {
    const entry = redisStore.get(key)
    if (!entry) return false
    if (Date.now() > entry.expiresAt) {
      redisStore.delete(key)
      return false
    }
    return true
  }),
  ttl: jest.fn(async (key: string) => {
    const entry = redisStore.get(key)
    if (!entry) return -2
    return Math.ceil((entry.expiresAt - Date.now()) / 1000)
  }),
}

// ─── SMS mock ────────────────────────────────────────────────────────────────

const mockSmsService = {
  sendOtp: jest.fn(async () => ({
    success: true,
    provider: 'twilio' as const,
  })),
}

// ─── Prisma mock ─────────────────────────────────────────────────────────────

const EXISTING_USER_PHONE = '+201099990001' // '+2' + EXISTING_PHONE — matches auth.service E.164 conversion
const NEW_USER_PHONE = '+2001012345678'
const EXISTING_USER_ID = 'existing-user-uuid-001'
const NEW_USER_ID = 'new-user-uuid-002'
const DEFAULT_NEIGHBORHOOD_ID = '00000000-0000-0000-0000-000000000001'

const mockPrismaService = {
  user: {
    findUnique: jest.fn(async ({ where }: { where: { phone: string } }) => {
      if (where.phone === EXISTING_USER_PHONE) {
        return { id: EXISTING_USER_ID, phone: EXISTING_USER_PHONE, role: 'customer' }
      }
      return null
    }),
    create: jest.fn(async ({ data }: { data: { phone: string; role: string; neighborhoodId: string } }) => ({
      id: NEW_USER_ID,
      phone: data.phone,
      role: data.role,
      neighborhoodId: data.neighborhoodId,
    })),
  },
  merchant: {
    create: jest.fn(async () => ({ id: 'merchant-uuid' })),
  },
  driver: {
    create: jest.fn(async () => ({ id: 'driver-uuid' })),
  },
}

// ─── Firebase Admin mock ──────────────────────────────────────────────────────

const MOCK_CUSTOM_TOKEN = 'mock-firebase-custom-token-abc123'

jest.mock('firebase-admin', () => ({
  auth: () => ({
    createCustomToken: jest.fn(async () => MOCK_CUSTOM_TOKEN),
  }),
  apps: [],
}))

// ─── Test helper: extract OTP from Redis after sendOtp call ──────────────────

import * as crypto from 'crypto'

function captureOtpFromRedis(phone: string): string | null {
  // The service stores SHA-256(otp) under key otp:{phone}
  // We can't reverse the hash, but we can intercept it via the mock's 'set' calls
  const calls = mockRedisService.set.mock.calls as Array<[string, string, number]>
  const otpCall = calls.find(([key]) => key === `otp:${phone}`)
  return otpCall ? otpCall[1] : null // returns the stored hash
}

// ─── Setup ───────────────────────────────────────────────────────────────────

const VALID_PHONE = '01084567890'        // Valid Egyptian Etisalat number
const EXISTING_PHONE = '01099990001'     // Phone of pre-existing user
const INVALID_PHONE = '07012345678'      // Not a valid Egyptian format

describe('Story 2.1 — OTP Phone Registration (E2E)', () => {
  let app: INestApplication
  let authService: AuthService

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      // Build a minimal host module — avoids global-module issues with RedisModule
      controllers: [AuthController],
      providers: [
        AuthService,
        { provide: RedisService, useValue: mockRedisService },
        { provide: SmsService, useValue: mockSmsService },
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    })
      .compile()

    app = moduleFixture.createNestApplication()
    // Mirror production setup from main.ts
    app.setGlobalPrefix('api/v1')
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))
    await app.init()

    authService = moduleFixture.get(AuthService)
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    redisStore.clear()
    jest.clearAllMocks()
  })

  // ══════════════════════════════════════════════════════════
  // AC1: POST /api/v1/auth/otp/send
  // ══════════════════════════════════════════════════════════

  describe('POST /api/v1/auth/otp/send', () => {
    it('AC1 — returns { data: { sent: true } } for valid Egyptian phone', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send')
        .send({ phone: VALID_PHONE, role: 'customer' })
        .expect(HttpStatus.OK)
        .expect((res) => {
          expect(res.body).toEqual({ data: { sent: true } })
        })
    })

    it('AC1 — stores hashed OTP in Redis (not plaintext)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send')
        .send({ phone: VALID_PHONE, role: 'customer' })
        .expect(HttpStatus.OK)

      // Confirm OTP was stored (set was called with otp:{phone} key)
      const setCalls = mockRedisService.set.mock.calls as Array<[string, string, number]>
      const otpEntry = setCalls.find(([key]) => key === `otp:${VALID_PHONE}`)
      expect(otpEntry).toBeDefined()
      // Value should be 64-char hex (SHA-256), NOT a 6-digit number
      expect(otpEntry![1]).toMatch(/^[0-9a-f]{64}$/)
    })

    it('AC1 — rejects invalid phone format with HTTP 400', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send')
        .send({ phone: INVALID_PHONE, role: 'customer' })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('AC1 — rejects missing role with HTTP 400', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send')
        .send({ phone: VALID_PHONE })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('AC1 — rejects invalid role with HTTP 400', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send')
        .send({ phone: VALID_PHONE, role: 'admin' })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('AC3 — returns 429 if phone is locked out', async () => {
      // Simulate lock by pre-inserting the locked key in Redis store
      const lockKey = `otp_locked:${VALID_PHONE}`
      redisStore.set(lockKey, { value: '1', expiresAt: Date.now() + 900_000 })

      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send')
        .send({ phone: VALID_PHONE, role: 'customer' })
        .expect(HttpStatus.TOO_MANY_REQUESTS)
        .expect((res) => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          expect(res.body.code).toBe('OTP_LOCKED')
        })
    })

    it('AC4 — deletes OTP from Redis if SMS fails (no leftover guessable hash)', async () => {
      mockSmsService.sendOtp.mockResolvedValueOnce({ success: false, provider: 'vonage', error: 'Both providers failed' })

      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send')
        .send({ phone: VALID_PHONE, role: 'customer' })
        .expect(HttpStatus.INTERNAL_SERVER_ERROR)

      // The OTP key should have been deleted after SMS failure
      const delCalls = mockRedisService.del.mock.calls as Array<[string]>
      const deletedOtpKey = delCalls.find(([key]) => key === `otp:${VALID_PHONE}`)
      expect(deletedOtpKey).toBeDefined()
    })
  })

  // ══════════════════════════════════════════════════════════
  // AC2: POST /api/v1/auth/otp/verify-and-register
  // ══════════════════════════════════════════════════════════

  describe('POST /api/v1/auth/otp/verify-and-register', () => {
    /**
     * Helper: directly pre-populate Redis with a known OTP hash.
     * We choose a fixed OTP value and compute its SHA-256 hash, then store it —
     * exactly as the production code would. No need to spy on crypto.randomInt.
     */
    let capturedOtp: string

    beforeEach(async () => {
      capturedOtp = '654321' // known 6-digit OTP value

      // Pre-populate Redis with the SHA-256 hash of capturedOtp for VALID_PHONE
      const hash = crypto.createHash('sha256').update(capturedOtp).digest('hex')
      redisStore.set(`otp:${VALID_PHONE}`, {
        value: hash,
        expiresAt: Date.now() + 300_000,
      })
    })

    it('AC2 — happy path: new customer verifies OTP, gets customToken + userId', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-and-register')
        .send({ phone: VALID_PHONE, otp: capturedOtp, role: 'customer' })
        .expect(HttpStatus.OK)
        .expect((res) => {
          expect(res.body).toEqual({
            data: {
              customToken: MOCK_CUSTOM_TOKEN,
              userId: NEW_USER_ID,
              isNewUser: true,
            },
          })
        })
    })

    it('AC2 — existing user: returns existing userId with isNewUser=false', async () => {
      // Pre-populate Redis for EXISTING_PHONE
      const hash = crypto.createHash('sha256').update(capturedOtp).digest('hex')
      redisStore.set(`otp:${EXISTING_PHONE}`, {
        value: hash,
        expiresAt: Date.now() + 300_000,
      })

      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-and-register')
        .send({ phone: EXISTING_PHONE, otp: capturedOtp, role: 'customer' })
        .expect(HttpStatus.OK)
        .expect((res) => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          expect(res.body.data.userId).toBe(EXISTING_USER_ID)
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          expect(res.body.data.isNewUser).toBe(false)
        })
    })

    it('AC2 — OTP is deleted from Redis after successful verify (single-use)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-and-register')
        .send({ phone: VALID_PHONE, otp: capturedOtp, role: 'customer' })
        .expect(HttpStatus.OK)

      const delCalls = mockRedisService.del.mock.calls as Array<[string]>
      expect(delCalls.some(([key]) => key === `otp:${VALID_PHONE}`)).toBe(true)
    })

    it('AC2 — returns 400 for wrong OTP', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-and-register')
        .send({ phone: VALID_PHONE, otp: '000000', role: 'customer' })
        .expect(HttpStatus.BAD_REQUEST)
        .expect((res) => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          expect(res.body.code).toBe('OTP_INVALID')
        })
    })

    it('AC2 — returns 400 for expired OTP (key not in Redis)', async () => {
      // Don't pre-populate Redis — simulate expiry
      redisStore.clear()

      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-and-register')
        .send({ phone: VALID_PHONE, otp: capturedOtp, role: 'customer' })
        .expect(HttpStatus.BAD_REQUEST)
        .expect((res) => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          expect(res.body.code).toBe('OTP_EXPIRED')
        })
    })

    it('AC2 — creates merchant record when role is merchant', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-and-register')
        .send({ phone: VALID_PHONE, otp: capturedOtp, role: 'merchant' })
        .expect(HttpStatus.OK)

      expect(mockPrismaService.merchant.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: NEW_USER_ID,
            isActive: false,
          }) as unknown,
        }),
      )
    })

    it('AC2 — creates driver record when role is driver', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-and-register')
        .send({ phone: VALID_PHONE, otp: capturedOtp, role: 'driver' })
        .expect(HttpStatus.OK)

      expect(mockPrismaService.driver.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: NEW_USER_ID,
            isVerified: false,
          }) as unknown,
        }),
      )
    })

    it('AC2 — accepts optional neighborhoodId', async () => {
      const customNeighborhoodId = '11111111-1111-1111-1111-111111111111'
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-and-register')
        .send({ phone: VALID_PHONE, otp: capturedOtp, role: 'customer', neighborhoodId: customNeighborhoodId })
        .expect(HttpStatus.OK)

      expect(mockPrismaService.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            neighborhoodId: customNeighborhoodId,
          }) as unknown,
        }),
      )
    })

    it('AC2 — uses default neighborhood when neighborhoodId omitted', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-and-register')
        .send({ phone: VALID_PHONE, otp: capturedOtp, role: 'customer' })
        .expect(HttpStatus.OK)

      expect(mockPrismaService.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            neighborhoodId: DEFAULT_NEIGHBORHOOD_ID,
          }) as unknown,
        }),
      )
    })
  })

  // ══════════════════════════════════════════════════════════
  // AC3: Lockout after 5 failed attempts
  // ══════════════════════════════════════════════════════════

  describe('AC3 — Lockout after 5 consecutive wrong OTPs', () => {
    beforeEach(() => {
      // Pre-populate a valid OTP hash for VALID_PHONE
      const hash = crypto.createHash('sha256').update('999999').digest('hex')
      redisStore.set(`otp:${VALID_PHONE}`, {
        value: hash,
        expiresAt: Date.now() + 300_000,
      })
    })

    it('returns 429 with Arabic lockout message after 5 wrong attempts', async () => {
      const wrongOtp = '000000'

      // 4 failed attempts — should return 400 with remaining count
      for (let i = 1; i <= 4; i++) {
        const res = await request(app.getHttpServer())
          .post('/api/v1/auth/otp/verify-and-register')
          .send({ phone: VALID_PHONE, otp: wrongOtp, role: 'customer' })

        expect(res.status).toBe(HttpStatus.BAD_REQUEST)
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        expect(res.body.code).toBe('OTP_INVALID')

        // Re-insert the OTP hash since the 5-attempt loop reads from Redis each time
        // (In the real scenario the hash persists; our mock keeps it unless deleted)
      }

      // 5th attempt — should lock and return 429
      const lockRes = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-and-register')
        .send({ phone: VALID_PHONE, otp: wrongOtp, role: 'customer' })

      expect(lockRes.status).toBe(HttpStatus.TOO_MANY_REQUESTS)
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(lockRes.body.code).toBe('OTP_LOCKED')
      // AC3: Arabic message must mention 15 minutes
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(lockRes.body.message as string).toMatch(/15/)

      // 6th attempt (after lock) — should return 429 immediately
      // The otp_locked key is now in Redis
      const afterLockRes = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-and-register')
        .send({ phone: VALID_PHONE, otp: wrongOtp, role: 'customer' })

      expect(afterLockRes.status).toBe(HttpStatus.TOO_MANY_REQUESTS)
    })
  })
})
