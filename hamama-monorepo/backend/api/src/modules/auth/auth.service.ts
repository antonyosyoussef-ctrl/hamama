import {
  Injectable,
  Logger,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import { Queue } from 'bullmq'
import * as crypto from 'crypto'
import * as admin from 'firebase-admin'
import { RedisService } from '../redis/redis.service'
import { SmsService } from '../sms/sms.service'
import { PrismaService } from '../../prisma/prisma.service'
import { ReferralService } from '../referral/referral.service'
import { EncryptionService } from '../../common/encryption.service'
import { createLocalDevToken, getLocalMockOtp, isLocalMockAuthEnabled } from '../../common/local-auth'
import { areLocalQueuesDisabled } from '../../common/local-runtime'
import type { SendOtpDto } from './dto/send-otp.dto'
import type { VerifyOtpDto } from './dto/verify-otp.dto'
import type { SendLoginOtpDto } from './dto/send-login-otp.dto'
import type { VerifyLoginOtpDto } from './dto/verify-login-otp.dto'

/** Normalise a phone to E.164 lower-case for HMAC consistency */
function toE164(phone: string): string {
  return `+2${phone.trim()}`
}

// ─── Constants ────────────────────────────────────────────────────────────────
const OTP_TTL_SECONDS = 300           // 5 minutes — NFR-02.5
const LOCK_TTL_SECONDS = 900          // 15 minutes — AC3
const MAX_ATTEMPTS = 5                // AC3
const DEFAULT_NEIGHBORHOOD_ID = '00000000-0000-4000-8000-000000000001' // Seed neighborhood
const CONSENT_VERSION = 'v1'          // Story 2.6 AC1: current consent policy version
const DELETION_DELAY_MS = 72 * 60 * 60 * 1000 // 72 hours — Story 2.6 AC3

// ─── Redis Key Helpers ────────────────────────────────────────────────────────
function otpKey(phone: string): string {
  return `otp:${phone}`
}
function attemptsKey(phone: string): string {
  return `otp_attempts:${phone}`
}
function lockedKey(phone: string): string {
  return `otp_locked:${phone}`
}
function createOtp(): string {
  return isLocalMockAuthEnabled() ? getLocalMockOtp() : crypto.randomInt(100_000, 999_999).toString()
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name)

  constructor(
    private readonly redis: RedisService,
    private readonly sms: SmsService,
    private readonly prisma: PrismaService,
    private readonly referralService: ReferralService,
    private readonly encryption: EncryptionService,
    @InjectQueue('data-deletion') private readonly deletionQueue: Queue,
  ) {}

  // ── Send OTP ───────────────────────────────────────────────────────────────
  async sendOtp(dto: SendOtpDto): Promise<{ sent: boolean }> {
    const { phone } = dto

    // Check lockout
    if (await this.redis.exists(lockedKey(phone))) {
      const ttl = await this.redis.ttl(lockedKey(phone))
      const mins = Math.ceil(ttl / 60)
      throw new HttpException(
        {
          message: `تم حظر الدخول لمدة 15 دقيقة — حاول مرة أخرى بعدين (${mins} دقيقة متبقية)`,
          code: 'OTP_LOCKED',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      )
    }

    // Generate 6-digit OTP using cryptographically secure random (not Math.random)
    const otp = createOtp()

    // Hash OTP before storing in Redis — prevents leakage from Redis dump
    const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex')

    // Store hashed OTP with 5-min TTL (single-use — deleted after successful verify)
    await this.redis.set(otpKey(phone), hashedOtp, OTP_TTL_SECONDS)

    // Convert Egyptian phone to E.164 format for SMS APIs
    const e164 = `+2${phone}`

    // Send via SMS service (primary Twilio → fallback Vonage within 10s)
    const result = await this.sms.sendOtp(e164, otp)
    if (!result.success) {
      // Clean up stored OTP — don't leave a guessable hash in Redis if delivery failed
      await this.redis.del(otpKey(phone))
      this.logger.error(`All SMS providers failed for ${phone}: ${result.error ?? 'unknown error'}`)
      throw new InternalServerErrorException({
        message: 'خدمة الرسائل القصيرة غير متاحة حالياً — حاول مرة أخرى',
        code: 'SMS_SEND_FAILED',
      })
    }

    this.logger.log(`OTP sent to ${phone} via ${result.provider}`)
    return { sent: true }
  }

  // ── Verify OTP & Register ──────────────────────────────────────────────────
  async verifyAndRegister(
    dto: VerifyOtpDto,
  ): Promise<{ customToken: string; userId: string; isNewUser: boolean }> {
    const { phone, otp, role, neighborhoodId } = dto

    // 1. Check lockout
    if (await this.redis.exists(lockedKey(phone))) {
      throw new HttpException(
        {
          message: 'تم حظر الدخول لمدة 15 دقيقة — حاول مرة أخرى بعدين',
          code: 'OTP_LOCKED',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      )
    }
    // 2. Retrieve stored hashed OTP
    const storedHash = await this.redis.get(otpKey(phone))
    if (!storedHash) {
      throw new BadRequestException({
        message: 'كود التحقق انتهت صلاحيته — اطلب كود جديد',
        code: 'OTP_EXPIRED',
      })
    }

    // 3. Verify OTP (compare hashes — timing-safe)
    const incomingHash = crypto.createHash('sha256').update(otp).digest('hex')
    const isValid = crypto.timingSafeEqual(
      Buffer.from(storedHash, 'hex'),
      Buffer.from(incomingHash, 'hex'),
    )

    if (!isValid) {
      // Increment failure counter
      const attempts = await this.redis.incr(attemptsKey(phone))
      // Set TTL on attempts key if first increment
      if (attempts === 1) {
        await this.redis.expire(attemptsKey(phone), OTP_TTL_SECONDS)
      }

      if (attempts >= MAX_ATTEMPTS) {
        // Lock account for 15 minutes
        await this.redis.set(lockedKey(phone), '1', LOCK_TTL_SECONDS)
        await this.redis.del(attemptsKey(phone))
        await this.redis.del(otpKey(phone))
        throw new HttpException(
          {
            message: 'تم حظر الدخول لمدة 15 دقيقة — حاول مرة أخرى بعدين',
            code: 'OTP_LOCKED',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        )
      }

      const remaining = MAX_ATTEMPTS - attempts
      throw new BadRequestException({
        message: `كود التحقق غلط — متبقي ${remaining} محاولة`,
        code: 'OTP_INVALID',
      })
    }

    // 4. OTP verified — clear Redis keys (single-use guarantee)
    await this.redis.del(otpKey(phone))
    await this.redis.del(attemptsKey(phone))

    // 5. Resolve neighborhood: use provided or fall back to seed neighborhood
    const resolvedNeighborhoodId = neighborhoodId ?? DEFAULT_NEIGHBORHOOD_ID

    // 6. Upsert User in PostgreSQL (idempotent across re-registrations)
    const e164Phone = toE164(phone)
    // Story 15-2: lookup via phoneHash (HMAC) — phone column is now encrypted
    const existingUser = await this.prisma.user.findUnique({
      where: { phoneHash: this.encryption.hmac(e164Phone) },
    })

    let userId: string
    let isNewUser: boolean

    if (existingUser) {
      userId = existingUser.id
      isNewUser = false
    } else {
      try {
        const newUser = await this.prisma.user.create({
          data: {
            phone: e164Phone,
            role,
            neighborhoodId: resolvedNeighborhoodId,
          },
        })

        // Create role-specific record
        if (role === 'merchant') {
          await this.prisma.merchant.create({
            data: {
              userId: newUser.id,
              name: '',          // Merchant name is set during onboarding
              isActive: false,   // Requires admin approval — Story 2-4
              neighborhoodId: resolvedNeighborhoodId,
            },
          })
        } else if (role === 'driver') {
          await this.prisma.driver.create({
            data: {
              userId: newUser.id,
              isVerified: false,  // Requires ID upload + admin approval — Story 2-3
              neighborhoodId: resolvedNeighborhoodId,
            },
          })
        }

        userId = newUser.id
        isNewUser = true
      } catch (err: unknown) {
        // Handle race condition: concurrent verify requests for same phone
        // If unique constraint fires, fetch the user that won the race
        const isUniqueViolation =
          typeof err === 'object' &&
          err !== null &&
          'code' in err &&
          (err as { code: string }).code === 'P2002'
        if (isUniqueViolation) {
          // Story 15-2: use phoneHash for lookup — phone column is encrypted
          const raceWinner = await this.prisma.user.findUnique({
            where: { phoneHash: this.encryption.hmac(e164Phone) },
          })
          if (!raceWinner) throw new ConflictException({ message: 'خطأ في إنشاء الحساب', code: 'USER_CREATE_CONFLICT' })
          userId = raceWinner.id
          isNewUser = false
        } else {
          throw err
        }
      }
    }

    // 7. Mint Firebase custom token with role + neighborhoodId claims
    const customToken = isLocalMockAuthEnabled()
      ? createLocalDevToken(userId, role, resolvedNeighborhoodId)
      : await this.createFirebaseCustomToken(userId, role, resolvedNeighborhoodId)

    this.logger.log(`User ${userId} registered/logged-in as ${role} [new=${isNewUser}]`)

    // Story 7.3: If a referral code was provided and this is a new customer, apply attribution.
    // Fire-and-forget — referral errors must NOT block login.
    if (isNewUser && role === 'customer' && dto.referralCode) {
      this.referralService
        .applyReferral({ code: dto.referralCode }, userId)
        .catch((err) => this.logger.warn(`Referral attribution failed for ${userId}: ${String(err)}`))
    }

    return { customToken, userId, isNewUser }
  }

  // ── Send Login OTP (returning users only) ─────────────────────────────────
  /**
   * Story 2.2 — AC1, AC3
   * Sends OTP only if the phone number is already registered.
   * If not registered → 404 with Arabic message.
   */
  async sendLoginOtp(dto: SendLoginOtpDto): Promise<{ sent: boolean }> {
    const { phone } = dto
    const e164Phone = toE164(phone)

    // Check lockout (same Redis key pattern as registration)
    if (await this.redis.exists(lockedKey(phone))) {
      const ttl = await this.redis.ttl(lockedKey(phone))
      const mins = Math.ceil(ttl / 60)
      throw new HttpException(
        {
          message: `تم حظر الدخول لمدة 15 دقيقة — حاول مرة أخرى بعدين (${mins} دقيقة متبقية)`,
          code: 'OTP_LOCKED',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      )
    }

    // AC3 — Verify phone is registered before sending OTP
    // Story 15-2: use phoneHash — phone column is encrypted
    const existingUser = await this.prisma.user.findUnique({
      where: { phoneHash: this.encryption.hmac(e164Phone) },
    })
    if (!existingUser) {
      throw new NotFoundException({
        message: 'الرقم ده مش مسجل — سجّل كمستخدم جديد',
        code: 'USER_NOT_FOUND',
      })
    }

    // Generate and store OTP (same flow as registration)
    const otp = createOtp()
    const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex')
    await this.redis.set(otpKey(phone), hashedOtp, OTP_TTL_SECONDS)

    const result = await this.sms.sendOtp(e164Phone, otp)
    if (!result.success) {
      await this.redis.del(otpKey(phone))
      this.logger.error(`All SMS providers failed for ${phone} (login): ${result.error ?? 'unknown error'}`)
      throw new InternalServerErrorException({
        message: 'خدمة الرسائل القصيرة غير متاحة حالياً — حاول مرة أخرى',
        code: 'SMS_SEND_FAILED',
      })
    }

    this.logger.log(`Login OTP sent to ${phone} via ${result.provider}`)
    return { sent: true }
  }

  // ── Verify Login OTP ───────────────────────────────────────────────────────
  /**
   * Story 2.2 — AC1
   * Verifies OTP for a registered user and returns a Firebase custom token.
   * Role and neighborhoodId are retrieved from the DB (not from the request).
   */
  async verifyLogin(
    dto: VerifyLoginOtpDto,
  ): Promise<{ customToken: string; userId: string; role: string; neighborhoodId: string }> {
    const { phone, otp } = dto

    // 1. Check lockout
    if (await this.redis.exists(lockedKey(phone))) {
      throw new HttpException(
        {
          message: 'تم حظر الدخول لمدة 15 دقيقة — حاول مرة أخرى بعدين',
          code: 'OTP_LOCKED',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      )
    }

    // 2. Retrieve stored hashed OTP
    const storedHash = await this.redis.get(otpKey(phone))
    if (!storedHash) {
      throw new BadRequestException({
        message: 'كود التحقق انتهت صلاحيته — اطلب كود جديد',
        code: 'OTP_EXPIRED',
      })
    }

    // 3. Verify OTP (timing-safe comparison)
    const incomingHash = crypto.createHash('sha256').update(otp).digest('hex')
    const isValid = crypto.timingSafeEqual(
      Buffer.from(storedHash, 'hex'),
      Buffer.from(incomingHash, 'hex'),
    )

    if (!isValid) {
      const attempts = await this.redis.incr(attemptsKey(phone))
      if (attempts === 1) {
        await this.redis.expire(attemptsKey(phone), OTP_TTL_SECONDS)
      }

      if (attempts >= MAX_ATTEMPTS) {
        await this.redis.set(lockedKey(phone), '1', LOCK_TTL_SECONDS)
        await this.redis.del(attemptsKey(phone))
        await this.redis.del(otpKey(phone))
        throw new HttpException(
          {
            message: 'تم حظر الدخول لمدة 15 دقيقة — حاول مرة أخرى بعدين',
            code: 'OTP_LOCKED',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        )
      }

      const remaining = MAX_ATTEMPTS - attempts
      throw new BadRequestException({
        message: `كود التحقق غلط — متبقي ${remaining} محاولة`,
        code: 'OTP_INVALID',
      })
    }

    // 4. OTP verified — clear Redis keys
    await this.redis.del(otpKey(phone))
    await this.redis.del(attemptsKey(phone))

    // 5. Lookup existing user (role + neighborhoodId from DB — not from request)
    const e164Phone = toE164(phone)
    // Story 15-2: use phoneHash — phone column is encrypted
    const user = await this.prisma.user.findUnique({
      where: { phoneHash: this.encryption.hmac(e164Phone) },
    })
    if (!user) {
      // Should not happen (send-login validates user exists), but guard defensively
      throw new NotFoundException({
        message: 'الرقم ده مش مسجل — سجّل كمستخدم جديد',
        code: 'USER_NOT_FOUND',
      })
    }

    // 6. Mint Firebase custom token with role + neighborhoodId from DB
    const customToken = isLocalMockAuthEnabled()
      ? createLocalDevToken(user.id, user.role, user.neighborhoodId)
      : await this.createFirebaseCustomToken(user.id, user.role, user.neighborhoodId)

    this.logger.log(`User ${user.id} logged in as ${user.role}`)
    return { customToken, userId: user.id, role: user.role, neighborhoodId: user.neighborhoodId }
  }

  // ── Logout — Revoke Firebase refresh tokens ────────────────────────────────
  /**
   * Story 2.5 — AC2
   * Revokes all Firebase refresh tokens for the user, invalidating all active
   * sessions server-side. The client must also call firebase.auth().signOut()
   * to clear the local session token.
   */
  async logout(uid: string): Promise<{ loggedOut: boolean }> {
    if (isLocalMockAuthEnabled()) {
      this.logger.warn(`LOCAL_AUTH_MODE=mock: skipping Firebase token revocation for uid=${uid}`)
      return { loggedOut: true }
    }

    try {
      await admin.auth().revokeRefreshTokens(uid)
      this.logger.log(`Firebase refresh tokens revoked for uid=${uid}`)
    } catch (err) {
      this.logger.error(`Failed to revoke tokens for uid=${uid}: ${String(err)}`)
      throw new InternalServerErrorException({
        message: 'خطأ في تسجيل الخروج — حاول مرة أخرى',
        code: 'LOGOUT_FAILED',
      })
    }
    return { loggedOut: true }
  }

  // ── Record Privacy Consent ─────────────────────────────────────────────────
  /**
   * Story 2.6 — AC1
   * Records that the authenticated user has given explicit informed consent
   * to data collection per Egypt's PDPL Law 151/2020.
   * Called immediately after the user taps "أوافق وأكمل التسجيل" on the consent screen.
   */
  async recordConsent(uid: string): Promise<{ recorded: boolean }> {
    const user = await this.prisma.user.findUnique({ where: { id: uid } })
    if (!user) {
      throw new NotFoundException({ message: 'المستخدم غير موجود', code: 'USER_NOT_FOUND' })
    }

    await this.prisma.user.update({
      where: { id: uid },
      data: {
        consentVersion: CONSENT_VERSION,
        consentGivenAt: new Date(),
      },
    })

    this.logger.log(`Privacy consent v${CONSENT_VERSION} recorded for uid=${uid}`)
    return { recorded: true }
  }

  // ── Request Account Deletion ───────────────────────────────────────────────
  /**
   * Story 2.6 — AC2 & AC3
   * Initiates PDPL-compliant data deletion:
   *  1. Revokes Firebase refresh tokens immediately
   *  2. Creates DataDeletionRequest record
   *  3. Writes audit log entry
   *  4. Enqueues BullMQ job to anonymise PII after 72 hours
   */
  async requestDeletion(uid: string): Promise<{ requested: boolean }> {
    const user = await this.prisma.user.findUnique({ where: { id: uid } })
    if (!user) {
      throw new NotFoundException({ message: 'المستخدم غير موجود', code: 'USER_NOT_FOUND' })
    }

    // Idempotency guard: if a pending deletion request already exists, return early.
    // Prevents duplicate BullMQ jobs in case a still-valid token replays the request
    // (Firebase tokens remain valid up to 1 hour post-revocation).
    const existingRequest = await this.prisma.dataDeletionRequest.findFirst({
      where: { userId: uid, status: 'pending' },
    })
    if (existingRequest) {
      this.logger.warn(`Duplicate deletion request ignored for uid=${uid} — request ${existingRequest.id} already pending`)
      return { requested: true }
    }

    // 1. Revoke Firebase refresh tokens immediately — AC2
    if (isLocalMockAuthEnabled()) {
      this.logger.warn(`LOCAL_AUTH_MODE=mock: skipping Firebase deletion revocation for uid=${uid}`)
    } else {
      try {
        await admin.auth().revokeRefreshTokens(uid)
        this.logger.log(`Firebase tokens revoked immediately for deletion request uid=${uid}`)
      } catch (err) {
        // Non-fatal: log but continue (PII deletion still happens via BullMQ job)
        this.logger.error(`Firebase revocation failed for uid=${uid} during deletion: ${String(err)}`)
      }
    }

    // 2. Create DataDeletionRequest record + Audit log in a transaction — AC2
    const [deletionRequest] = await this.prisma.$transaction([
      this.prisma.dataDeletionRequest.create({
        data: { userId: uid },
      }),
      // Audit log — notifies admin (visible in admin dashboard)
      // Uses a system-level user ID as performedBy (the user themselves triggered this)
      this.prisma.auditLog.create({
        data: {
          action: 'privacy_deletion_requested',
          entityType: 'user',
          entityId: uid,
          performedBy: uid,  // user requested their own deletion
          notes: `PDPL Law 151/2020: Data deletion requested by user. Firebase auth revoked immediately. PII to be anonymised within 72 hours.`,
        },
      }),
    ])

    if (areLocalQueuesDisabled()) {
      this.logger.warn(`LOCAL_DISABLE_QUEUES=true: data deletion job skipped for requestId=${deletionRequest.id}`)
    } else {
      // 3. Enqueue BullMQ job with 72-hour delay — AC3
      await this.deletionQueue.add(
        'anonymise-user-pii',
        { userId: uid, requestId: deletionRequest.id },
        { delay: DELETION_DELAY_MS, attempts: 3, backoff: { type: 'exponential', delay: 60_000 } },
      )

      this.logger.log(`Data deletion requested for uid=${uid}, requestId=${deletionRequest.id}, job enqueued with 72h delay`)
    }
    return { requested: true }
  }

  private async createFirebaseCustomToken(userId: string, role: string, neighborhoodId: string): Promise<string> {
    try {
      return await admin.auth().createCustomToken(userId, { role, neighborhoodId })
    } catch (err) {
      this.logger.error(`Firebase createCustomToken failed for ${userId}: ${String(err)}`)
      throw new InternalServerErrorException({
        message: 'خطأ في إنشاء جلسة المستخدم — حاول مرة أخرى',
        code: 'FIREBASE_TOKEN_FAILED',
      })
    }
  }
}

