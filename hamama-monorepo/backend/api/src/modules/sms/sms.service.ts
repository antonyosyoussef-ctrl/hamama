import { Injectable, Logger } from '@nestjs/common'
import * as Sentry from '@sentry/nestjs'
import twilio from 'twilio'
import { Vonage } from '@vonage/server-sdk'
import { isLocalMockAuthEnabled } from '../../common/local-auth'
import { PrismaService } from '../../prisma/prisma.service'
import { EncryptionService } from '../../common/encryption.service'

export interface SmsResult {
  success: boolean
  provider: 'twilio' | 'vonage'
  error?: string
}

/**
 * SmsService — Primary/Secondary provider pattern
 * Primary: Twilio
 * Secondary: Vonage (failover if primary fails within 10s — NFR-06.5)
 *
 * Story 15-4:
 *  - Sentry.captureMessage on failover (warning) and total failure (error)
 *  - Writes OtpDeliveryLog per attempt (phone stored as HMAC, PII-safe)
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name)
  private readonly smsTimeoutMs = 10_000

  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  async sendOtp(toE164: string, otp: string): Promise<SmsResult> {
    if (isLocalMockAuthEnabled()) {
      this.logger.warn(`LOCAL_AUTH_MODE=mock: OTP for ${toE164} is ${otp}`)
      return { success: true, provider: 'twilio' }
    }

    const phoneHash = this.encryption.hmac(toE164)

    // Try primary provider first (Twilio)
    const primaryStart = Date.now()
    try {
      await this.withTimeout(this.sendViaTwilio(toE164, otp), this.smsTimeoutMs)
      void this.logDelivery(phoneHash, 'twilio', 'delivered', Date.now() - primaryStart)
      return { success: true, provider: 'twilio' }
    } catch (primaryErr) {
      const primaryDuration = Date.now() - primaryStart
      void this.logDelivery(phoneHash, 'twilio', 'failed', primaryDuration, String(primaryErr))
      this.logger.warn(
        `Primary SMS provider (Twilio) failed: ${String(primaryErr)}. Falling back to Vonage.`,
      )
      // Story 15-4: alert Sentry on failover
      Sentry.captureMessage('SMS_FAILOVER_TO_SECONDARY', {
        level: 'warning',
        extra: { phone: toE164, reason: String(primaryErr) },
      })
    }

    // Failover to secondary provider (Vonage) — NFR-06.5
    const secondaryStart = Date.now()
    try {
      await this.withTimeout(this.sendViaVonage(toE164, otp), this.smsTimeoutMs)
      void this.logDelivery(phoneHash, 'vonage', 'delivered', Date.now() - secondaryStart)
      return { success: true, provider: 'vonage' }
    } catch (secondaryErr) {
      const errorMsg = String(secondaryErr)
      void this.logDelivery(phoneHash, 'vonage', 'failed', Date.now() - secondaryStart, errorMsg)
      this.logger.error(`Secondary SMS provider (Vonage) also failed: ${errorMsg}`)
      // Story 15-4: alert Sentry on total SMS failure
      Sentry.captureMessage('SMS_TOTAL_FAILURE', {
        level: 'error',
        extra: { phone: toE164, error: errorMsg },
      })
      return { success: false, provider: 'vonage', error: errorMsg }
    }
  }

  private async sendViaTwilio(toE164: string, otp: string): Promise<void> {
    const accountSid = process.env['TWILIO_ACCOUNT_SID']
    const authToken = process.env['TWILIO_AUTH_TOKEN']
    const from = process.env['TWILIO_PHONE_NUMBER']

    if (!accountSid || !authToken || !from) {
      throw new Error('Twilio credentials not configured')
    }

    const client = twilio(accountSid, authToken)
    await client.messages.create({
      body: `كود التحقق لحمامة: ${otp} — صالح 5 دقايق فقط`,
      from,
      to: toE164,
    })
  }

  private async sendViaVonage(toE164: string, otp: string): Promise<void> {
    const apiKey = process.env['VONAGE_API_KEY']
    const apiSecret = process.env['VONAGE_API_SECRET']
    const from = process.env['VONAGE_FROM'] ?? 'Hamama'

    if (!apiKey || !apiSecret) {
      throw new Error('Vonage credentials not configured')
    }

    const vonage = new Vonage({ apiKey, apiSecret })
    // Strip leading + for Vonage (expects numeric without '+' in some versions)
    const to = toE164.replace(/^\+/, '')
    await vonage.sms.send({
      to,
      from,
      text: `كود التحقق لحمامة: ${otp} — صالح 5 دقايق فقط`,
    })
  }

  private withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`SMS provider timed out after ${ms}ms`)), ms)
      promise
        .then((val) => {
          clearTimeout(timer)
          resolve(val)
        })
        .catch((err: unknown) => {
          clearTimeout(timer)
          reject(err)
        })
    })
  }

  /** Write an OtpDeliveryLog row (fire-and-forget; errors are only logged) */
  private async logDelivery(
    phoneHash: string,
    provider: 'twilio' | 'vonage',
    status: 'delivered' | 'failed',
    durationMs: number,
    errorMessage?: string,
  ): Promise<void> {
    try {
      await this.prisma.otpDeliveryLog.create({
        data: { phoneHash, provider, status, durationMs, errorMessage },
      })
    } catch (err) {
      this.logger.warn(`OtpDeliveryLog write failed: ${String(err)}`)
    }
  }

  // ─── Story 7.5: Trusted Contact Delivery Notification ───────────────────────

  /**
   * Send a delivery notification to the senior customer's trusted family contact.
   *
   * AC5: Sent fire-and-forget after delivery is confirmed.
   * Uses the same Twilio/Vonage failover pattern as sendOtp.
   *
   * @param trustedPhoneLocal - Egyptian mobile number in local format (01XXXXXXXXX)
   * @param context           - Order context for the notification message body
   */
  async sendTrustedContactNotification(
    trustedPhoneLocal: string,
    context: { customerName: string; merchantName: string; orderId: string },
  ): Promise<SmsResult> {
    // Convert local Egyptian format to E.164 for provider APIs
    const toE164 = `+2${trustedPhoneLocal}`
    const body =
      `حمامة: وصل أوردر ${context.customerName} من ${context.merchantName}. ` +
      `رقم الأوردر: ${context.orderId.slice(-6).toUpperCase()}`

    try {
      await this.withTimeout(this.sendNotificationViaTwilio(toE164, body), this.smsTimeoutMs)
      return { success: true, provider: 'twilio' }
    } catch (primaryErr) {
      this.logger.warn(
        `Trusted contact SMS (Twilio) failed: ${String(primaryErr)}. Falling back to Vonage.`,
      )
    }

    try {
      await this.withTimeout(this.sendNotificationViaVonage(toE164, body), this.smsTimeoutMs)
      return { success: true, provider: 'vonage' }
    } catch (secondaryErr) {
      const errorMsg = String(secondaryErr)
      this.logger.error(`Trusted contact SMS (Vonage) also failed: ${errorMsg}`)
      return { success: false, provider: 'vonage', error: errorMsg }
    }
  }

  // ─── Story 9.2: Merchant Approval / Rejection Notification ─────────────────

  /**
   * Send an approval or rejection notification SMS to a merchant.
   *
   * AC2 / AC3: Merchant receives activation or rejection notice via SMS.
   * Uses the same Twilio/Vonage failover pattern as other notification methods.
   *
   * @param toLocalPhone - Egyptian mobile number in local format (01XXXXXXXXX)
   * @param body         - Full SMS message body in Arabic
   */
  async sendMerchantNotification(toLocalPhone: string, body: string): Promise<SmsResult> {
    const toE164 = `+2${toLocalPhone}`

    try {
      await this.withTimeout(this.sendNotificationViaTwilio(toE164, body), this.smsTimeoutMs)
      return { success: true, provider: 'twilio' }
    } catch (primaryErr) {
      this.logger.warn(
        `Merchant notification SMS (Twilio) failed: ${String(primaryErr)}. Falling back to Vonage.`,
      )
    }

    try {
      await this.withTimeout(this.sendNotificationViaVonage(toE164, body), this.smsTimeoutMs)
      return { success: true, provider: 'vonage' }
    } catch (secondaryErr) {
      const errorMsg = String(secondaryErr)
      this.logger.error(`Merchant notification SMS (Vonage) also failed: ${errorMsg}`)
      return { success: false, provider: 'vonage', error: errorMsg }
    }
  }

  private async sendNotificationViaTwilio(toE164: string, body: string): Promise<void> {
    const accountSid = process.env['TWILIO_ACCOUNT_SID']
    const authToken = process.env['TWILIO_AUTH_TOKEN']
    const from = process.env['TWILIO_PHONE_NUMBER']

    if (!accountSid || !authToken || !from) {
      throw new Error('Twilio credentials not configured')
    }

    const client = twilio(accountSid, authToken)
    await client.messages.create({ body, from, to: toE164 })
  }

  private async sendNotificationViaVonage(toE164: string, body: string): Promise<void> {
    const apiKey = process.env['VONAGE_API_KEY']
    const apiSecret = process.env['VONAGE_API_SECRET']
    const from = process.env['VONAGE_FROM'] ?? 'Hamama'

    if (!apiKey || !apiSecret) {
      throw new Error('Vonage credentials not configured')
    }

    const vonage = new Vonage({ apiKey, apiSecret })
    const to = toE164.replace(/^\+/, '')
    await vonage.sms.send({ to, from, text: body })
  }
}
