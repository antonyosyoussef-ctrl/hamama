import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')

// ─── Mock ESM-only packages BEFORE module imports ─────────────────────────────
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
 * E2E Tests — Story 2.2: OTP Login — Returning Users
 *
 * All external dependencies are mocked:
 *   - RedisService: in-memory Map (same pattern as Story 2.1 tests)
 *   - SmsService: mock that always succeeds
 *   - PrismaService: mock with a registered user + unregistered phone
 *   - firebase-admin: mock returning a static custom token
 *
 * Covers:
 *   AC1 — POST /api/v1/auth/otp/send-login (registered phone → OTP sent)
 *   AC1 — POST /api/v1/auth/otp/verify-login (correct OTP → Firebase token + role + neighborhoodId)
 *   AC2 — Session persistence is mobile-side; not testable at API level (verified in _layout.tsx)
 *   AC3 — POST /api/v1/auth/otp/send-login (unregistered phone → 404 Arabic message)
 *   Lockout — POST /api/v1/auth/otp/verify-login (5 failed attempts → 429)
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
// REGISTERED_PHONE: user exists in DB (returning user)
// UNREGISTERED_PHONE: user does NOT exist in DB (AC3)

const REGISTERED_PHONE = '01084567890'           // 11-digit Egyptian format
const REGISTERED_E164 = `+2${REGISTERED_PHONE}`  // E.164 format used in DB
const UNREGISTERED_PHONE = '01023456789'
const REGISTERED_USER_ID = 'returning-user-uuid-001'
const REGISTERED_USER_ROLE = 'customer'
const REGISTERED_NEIGHBORHOOD_ID = '00000000-0000-0000-0000-000000000002'

const mockPrismaService = {
  user: {
    findUnique: jest.fn(async ({ where }: { where: { phone: string } }) => {
      if (where.phone === REGISTERED_E164) {
        return {
          id: REGISTERED_USER_ID,
          phone: REGISTERED_E164,
          role: REGISTERED_USER_ROLE,
          neighborhoodId: REGISTERED_NEIGHBORHOOD_ID,
        }
      }
      return null // unregistered phone
    }),
  },
}

// ─── Firebase Admin mock ──────────────────────────────────────────────────────

const MOCK_CUSTOM_TOKEN = 'mock-firebase-login-token-xyz789'

jest.mock('firebase-admin', () => ({
  auth: () => ({
    createCustomToken: jest.fn(async () => MOCK_CUSTOM_TOKEN),
  }),
  apps: [],
}))

// ─── OTP Helper ──────────────────────────────────────────────────────────────
import * as crypto from 'crypto'

function preloadOtpInRedis(phone: string, otp: string) {
  const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex')
  redisStore.set(`otp:${phone}`, {
    value: hashedOtp,
    expiresAt: Date.now() + 300_000, // 5 minutes
  })
}

// ─── Setup ───────────────────────────────────────────────────────────────────

const VALID_OTP = '123456'
const WRONG_OTP = '999999'

describe('Story 2.2 — OTP Login — Returning Users (E2E)', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthService,
        { provide: RedisService, useValue: mockRedisService },
        { provide: SmsService, useValue: mockSmsService },
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile()

    app = moduleFixture.createNestApplication()
    app.setGlobalPrefix('api/v1')
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    redisStore.clear()
    jest.clearAllMocks()
  })

  // ══════════════════════════════════════════════════════════
  // AC1 + AC3: POST /api/v1/auth/otp/send-login
  // ══════════════════════════════════════════════════════════

  describe('POST /api/v1/auth/otp/send-login', () => {
    it('AC1 — returns { data: { sent: true } } for a registered phone', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send-login')
        .send({ phone: REGISTERED_PHONE })
        .expect(HttpStatus.OK)
        .expect((res) => {
          expect(res.body).toEqual({ data: { sent: true } })
        })
    })

    it('AC1 — stores hashed OTP in Redis (not plaintext) after successful send', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send-login')
        .send({ phone: REGISTERED_PHONE })
        .expect(HttpStatus.OK)

      const setCalls = mockRedisService.set.mock.calls as Array<[string, string, number]>
      const otpEntry = setCalls.find(([key]) => key === `otp:${REGISTERED_PHONE}`)
      expect(otpEntry).toBeDefined()
      // Value must be 64-char hex (SHA-256), NOT the 6-digit OTP
      expect(otpEntry![1]).toMatch(/^[0-9a-f]{64}$/)
    })

    it('AC3 — returns 404 with Arabic "مش مسجل" message for unregistered phone', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send-login')
        .send({ phone: UNREGISTERED_PHONE })
        .expect(HttpStatus.NOT_FOUND)
        .expect((res) => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          expect(res.body.message).toContain('مش مسجل')
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          expect(res.body.code).toBe('USER_NOT_FOUND')
        })
    })

    it('AC3 — does NOT send SMS for unregistered phone (no OTP generated)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send-login')
        .send({ phone: UNREGISTERED_PHONE })
        .expect(HttpStatus.NOT_FOUND)

      // SMS service must NOT be called
      expect(mockSmsService.sendOtp).not.toHaveBeenCalled()
      // Redis must NOT have an OTP key for this phone
      const storedOtp = await mockRedisService.get(`otp:${UNREGISTERED_PHONE}`)
      expect(storedOtp).toBeNull()
    })

    it('validates — rejects invalid Egyptian phone format with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send-login')
        .send({ phone: '07012345678' }) // invalid prefix
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('validates — rejects missing phone field with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send-login')
        .send({})
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('validates — rejects role field injection (no role field in DTO)', async () => {
      // Even if attacker sends role: 'admin', it must be stripped (ValidationPipe whitelist)
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send-login')
        .send({ phone: REGISTERED_PHONE, role: 'admin' })
        .expect(HttpStatus.OK) // role is stripped by whitelist, request succeeds
        .expect((res) => {
          expect(res.body).toEqual({ data: { sent: true } })
        })
    })

    it('lockout — returns 429 if phone is locked', async () => {
      // Pre-populate lock in Redis
      redisStore.set(`otp_locked:${REGISTERED_PHONE}`, {
        value: '1',
        expiresAt: Date.now() + 900_000,
      })

      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/send-login')
        .send({ phone: REGISTERED_PHONE })
        .expect(HttpStatus.TOO_MANY_REQUESTS)
        .expect((res) => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          expect(res.body.code).toBe('OTP_LOCKED')
        })
    })
  })

  // ══════════════════════════════════════════════════════════
  // AC1: POST /api/v1/auth/otp/verify-login
  // ══════════════════════════════════════════════════════════

  describe('POST /api/v1/auth/otp/verify-login', () => {
    it('AC1 — happy path: correct OTP → returns customToken, userId, role, neighborhoodId', async () => {
      preloadOtpInRedis(REGISTERED_PHONE, VALID_OTP)

      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-login')
        .send({ phone: REGISTERED_PHONE, otp: VALID_OTP })
        .expect(HttpStatus.OK)
        .expect((res) => {
          expect(res.body).toEqual({
            data: {
              customToken: MOCK_CUSTOM_TOKEN,
              userId: REGISTERED_USER_ID,
              role: REGISTERED_USER_ROLE,
              neighborhoodId: REGISTERED_NEIGHBORHOOD_ID,
            },
          })
        })
    })

    it('AC1 — role is restored from DB (not from request body)', async () => {
      preloadOtpInRedis(REGISTERED_PHONE, VALID_OTP)

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-login')
        .send({ phone: REGISTERED_PHONE, otp: VALID_OTP })
        .expect(HttpStatus.OK)

      // Role must match the DB user's role, not any request parameter
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(res.body.data.role).toBe(REGISTERED_USER_ROLE)
    })

    it('AC1 — neighborhoodId is restored from DB (not from request body)', async () => {
      preloadOtpInRedis(REGISTERED_PHONE, VALID_OTP)

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-login')
        .send({ phone: REGISTERED_PHONE, otp: VALID_OTP })
        .expect(HttpStatus.OK)

      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(res.body.data.neighborhoodId).toBe(REGISTERED_NEIGHBORHOOD_ID)
    })

    it('AC1 — clears OTP from Redis after successful login (single-use guarantee)', async () => {
      preloadOtpInRedis(REGISTERED_PHONE, VALID_OTP)

      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-login')
        .send({ phone: REGISTERED_PHONE, otp: VALID_OTP })
        .expect(HttpStatus.OK)

      // OTP key must be deleted from Redis after use
      const delCalls = mockRedisService.del.mock.calls as Array<[string]>
      const otpKeyDeleted = delCalls.find(([key]) => key === `otp:${REGISTERED_PHONE}`)
      expect(otpKeyDeleted).toBeDefined()
    })

    it('wrong OTP — returns 400 with remaining attempts count', async () => {
      preloadOtpInRedis(REGISTERED_PHONE, VALID_OTP)

      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-login')
        .send({ phone: REGISTERED_PHONE, otp: WRONG_OTP })
        .expect(HttpStatus.BAD_REQUEST)
        .expect((res) => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          expect(res.body.code).toBe('OTP_INVALID')
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          expect(res.body.message).toContain('متبقي')
        })
    })

    it('expires — returns 400 when OTP not in Redis (expired or never sent)', async () => {
      // Do NOT preload OTP — simulates expiry
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-login')
        .send({ phone: REGISTERED_PHONE, otp: VALID_OTP })
        .expect(HttpStatus.BAD_REQUEST)
        .expect((res) => {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          expect(res.body.code).toBe('OTP_EXPIRED')
        })
    })

    it('lockout — 5 wrong OTPs → 429 account locked for 15 minutes', async () => {
      // Run 5 wrong OTP attempts (each attempt should fail with 400 first, 429 on the 5th)
      for (let i = 0; i < 5; i++) {
        preloadOtpInRedis(REGISTERED_PHONE, VALID_OTP) // re-preload so OTP exists each time
        const res = await request(app.getHttpServer())
          .post('/api/v1/auth/otp/verify-login')
          .send({ phone: REGISTERED_PHONE, otp: WRONG_OTP })

        if (i < 4) {
          expect(res.status).toBe(HttpStatus.BAD_REQUEST)
        } else {
          // 5th attempt → lockout
          expect(res.status).toBe(HttpStatus.TOO_MANY_REQUESTS)
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          expect(res.body.code).toBe('OTP_LOCKED')
        }
      }

      // After lockout, even a correct OTP should be rejected
      preloadOtpInRedis(REGISTERED_PHONE, VALID_OTP)
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-login')
        .send({ phone: REGISTERED_PHONE, otp: VALID_OTP })
        .expect(HttpStatus.TOO_MANY_REQUESTS)
    })

    it('validates — rejects 5-digit OTP with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-login')
        .send({ phone: REGISTERED_PHONE, otp: '12345' })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('validates — rejects non-numeric OTP with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-login')
        .send({ phone: REGISTERED_PHONE, otp: 'abcdef' })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('validates — rejects missing otp field with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-login')
        .send({ phone: REGISTERED_PHONE })
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('security — rejects role injection: extra fields stripped by whitelist', async () => {
      preloadOtpInRedis(REGISTERED_PHONE, VALID_OTP)

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify-login')
        .send({ phone: REGISTERED_PHONE, otp: VALID_OTP, role: 'admin', neighborhoodId: 'evil-id' })
        .expect(HttpStatus.OK)

      // Role must still come from DB, not from the injected request fields
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(res.body.data.role).toBe(REGISTERED_USER_ROLE)
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(res.body.data.neighborhoodId).toBe(REGISTERED_NEIGHBORHOOD_ID)
    })
  })
})
