/**
 * DriverService — Story 2.3: Driver Identity Verification Upload
 *                  Story 6.4: Instant Cashout to Vodafone Cash
 *                  Story 6.5: Driver Earnings Dashboard
 *                  Story 6.6: Star Driver Badge & Performance Visibility
 *                  Story 6.7: VIP Driver Tier & Progression Screen
 *
 * Business logic for driver identity verification submission and cashout.
 */
import {
  Injectable,
  Logger,
  BadRequestException,
  ConflictException,
  Optional,
} from '@nestjs/common'
import * as fs from 'fs'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { PrismaService } from '../../prisma/prisma.service'
import { StorageService } from '../storage/storage.service'
import { DriverTierService, STAR_PROMOTION_THRESHOLD, STAR_PROMOTION_WINDOW, VIP_PROMOTION_THRESHOLD, VIP_PROMOTION_WINDOW, VIP_COMPLETION_RATE_THRESHOLD, VIP_TENURE_MONTHS } from './driver-tier.service'
import type { DriverWalletBalance, DriverCashoutResponse, DriverEarningsResponse, DriverEarningsPeriod, DriverEarningsSummary, DriverEarningsOrder, DriverTier, StarDriverBadge, DriverTierProgressResponse, DriverNextTierGaps } from '@hamama/shared-types'
import { areLocalQueuesDisabled } from '../../common/local-runtime'
import type { DriverGamificationService } from '../driver-gamification/driver-gamification.service'

export const CASHOUT_QUEUE = 'driver-cashout'

/** Minimum cashout amount in EGP */
const MIN_CASHOUT_EGP = 5

/** Mask a phone number — show first 3 and last 4 digits: 010****5678 */
function maskPhone(phone: string): string {
  if (phone.length < 8) return phone
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`
}

@Injectable()
export class DriverService {
  private readonly logger = new Logger(DriverService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly driverTierService: DriverTierService,
    @InjectQueue(CASHOUT_QUEUE) private readonly cashoutQueue: Queue,
    @Optional() private readonly gamificationService?: DriverGamificationService,
  ) {}

  /**
   * Submit driver identity verification documents.
   *
   * AC1: Upload National ID + selfie to private Firebase Storage bucket.
   * AC2: Set is_verified = false pending admin review.
   * AC3: Files stored privately — only accessible via signed URLs.
   *
   * Two-phase commit: if Prisma update fails after storage upload succeeds,
   * the uploaded files are deleted to avoid orphaned storage objects.
   *
   * @param userId - The driver's UUID (Firebase UID = Prisma User.id)
   * @param nationalIdFilePath - Temp disk path of the National ID photo (cleaned up on return)
   * @param nationalIdMime - MIME type (image/jpeg or image/png)
   * @param selfieFilePath - Temp disk path of the selfie (cleaned up on return)
   * @param selfieMime - MIME type (image/jpeg or image/png)
   * @returns { submitted: true }
   */
  async submitVerification(
    userId: string,
    nationalIdFilePath: string,
    nationalIdMime: string,
    selfieFilePath: string,
    selfieMime: string,
  ): Promise<{ submitted: boolean }> {
    // Validate the driver record exists (created during OTP registration in Story 2.1)
    const driver = await this.prisma.driver.findUnique({ where: { userId } })
    if (!driver) {
      throw new BadRequestException({
        message: 'حساب السائق غير موجود',
        code: 'DRIVER_NOT_FOUND',
      })
    }

    // Storage paths are predictable and idempotent — re-uploads overwrite the same file
    const nationalIdStoragePath = `drivers/${userId}/national-id.jpg`
    const selfieStoragePath = `drivers/${userId}/selfie.jpg`

    let nationalIdUploaded = false
    let selfieUploaded = false

    try {
      // Upload National ID photo to private bucket via disk streaming (no heap buffering)
      await this.storage.uploadFileFromPath(nationalIdFilePath, nationalIdMime, nationalIdStoragePath)
      nationalIdUploaded = true

      // Upload selfie to private bucket
      await this.storage.uploadFileFromPath(selfieFilePath, selfieMime, selfieStoragePath)
      selfieUploaded = true

      // Update Driver record: store paths + keep is_verified = false (pending admin review — Story 2.4)
      await this.prisma.driver.update({
        where: { id: driver.id },
        data: {
          nationalIdObjectKey: nationalIdStoragePath,
          selfieObjectKey: selfieStoragePath,
          isVerified: false,
        },
      })
    } catch (err) {
      // Two-phase commit compensation: delete uploaded files if DB update failed
      if (nationalIdUploaded) {
        await this.storage.deleteFile(nationalIdStoragePath)
      }
      if (selfieUploaded) {
        await this.storage.deleteFile(selfieStoragePath)
      }
      throw err
    } finally {
      // Always clean up temp files from OS disk regardless of outcome
      fs.rmSync(nationalIdFilePath, { force: true })
      fs.rmSync(selfieFilePath, { force: true })
    }

    this.logger.log(`Driver ${userId}: identity docs uploaded — awaiting admin review`)
    return { submitted: true }
  }

  // ─── Story 6.4: Wallet & Cashout ────────────────────────────────────────────

  /**
   * Get the driver's current wallet balance and masked Vodafone Cash phone.
   *
   * @param userId - Firebase UID of the authenticated driver
   */
  async getWalletBalance(userId: string): Promise<DriverWalletBalance> {
    const driver = await this.prisma.driver.findUnique({ where: { userId } })
    if (!driver) {
      throw new BadRequestException({ message: 'حساب السائق غير موجود', code: 'DRIVER_NOT_FOUND' })
    }

    return {
      balanceEGP: Number(driver.walletBalanceEGP),
      vodafoneCashPhone: driver.vodafoneCashPhone
        ? maskPhone(driver.vodafoneCashPhone)
        : null,
    }
  }

  /**
   * Initiate an instant cashout to the driver's Vodafone Cash wallet.
   *
   * Flow:
   *  1. Validate driver: exists, verified, has Vodafone Cash phone set
   *  2. Validate balance >= MIN_CASHOUT_EGP
   *  3. Check idempotency — reject if a cashout with this key already exists
   *  4. Create pending DriverCashout record + debit wallet atomically
   *  5. Enqueue BullMQ cashout job
   *
   * @param userId         - Firebase UID of the authenticated driver
   * @param idempotencyKey - Client-generated UUID to prevent double-spend
   */
  async requestCashout(
    userId: string,
    idempotencyKey: string,
  ): Promise<DriverCashoutResponse> {
    // 1. Validate driver
    const driver = await this.prisma.driver.findUnique({ where: { userId } })
    if (!driver) {
      throw new BadRequestException({ message: 'حساب السائق غير موجود', code: 'DRIVER_NOT_FOUND' })
    }
    if (!driver.isVerified) {
      throw new BadRequestException({
        message: 'حسابك لسه بيتراجع — مش ممكن تسحب دلوقتي',
        code: 'DRIVER_NOT_VERIFIED',
      })
    }
    if (!driver.vodafoneCashPhone) {
      throw new BadRequestException({
        message: 'مفيش رقم Vodafone Cash مسجل على حسابك',
        code: 'NO_VODAFONE_CASH_PHONE',
      })
    }

    // 2. Validate balance
    const balance = Number(driver.walletBalanceEGP)
    if (balance < MIN_CASHOUT_EGP) {
      throw new BadRequestException({
        message: `رصيدك أقل من الحد الأدنى للسحب (${MIN_CASHOUT_EGP} جنيه)`,
        code: 'INSUFFICIENT_BALANCE',
      })
    }

    // 3. Idempotency check
    const existing = await this.prisma.driverCashout.findUnique({
      where: { idempotencyKey },
    })
    if (existing) {
      // Return the existing cashout record (idempotent response)
      return {
        cashoutId: existing.id,
        status: existing.status as DriverCashoutResponse['status'],
        amountEGP: Number(existing.amountEGP),
        vodafoneCashPhone: maskPhone(driver.vodafoneCashPhone),
        paymobReferenceId: existing.paymobReferenceId ?? null,
      }
    }

    // 4. Check for already-pending cashout (in-flight guard)
    const pendingCashout = await this.prisma.driverCashout.findFirst({
      where: { driverId: driver.id, status: { in: ['pending', 'processing'] } },
    })
    if (pendingCashout) {
      throw new ConflictException({
        message: 'في سحب قيد المعالجة — انتظر لحد ما يكتمل',
        code: 'CASHOUT_IN_PROGRESS',
      })
    }

    // 5. Calculate challenge bonus (Story 14-2) + debit wallet atomically
    const pendingBonus = this.gamificationService
      ? await this.gamificationService.calculatePendingBonus(driver.id)
      : 0
    const totalCashout = balance + pendingBonus

    // Interactive transaction: create cashout, zero wallet, mark bonuses credited
    const cashout = await this.prisma.$transaction(async (tx) => {
      const created = await tx.driverCashout.create({
        data: {
          driverId: driver.id,
          amountEGP: totalCashout,
          status: 'pending',
          idempotencyKey,
        },
      })

      await tx.driver.update({
        where: { id: driver.id },
        data: { walletBalanceEGP: 0 },
      })

      // Story 14-2: mark all completed challenge bonuses as credited (idempotent)
      if (pendingBonus > 0 && this.gamificationService) {
        await this.gamificationService.markBonusCredited(driver.id, tx)
      }

      return created
    })

    if (areLocalQueuesDisabled()) {
      this.logger.warn(`LOCAL_DISABLE_QUEUES=true: cashout job skipped for cashoutId=${cashout.id}`)
    } else {
      // 6. Enqueue async BullMQ job
      await this.cashoutQueue.add(
        'process-cashout',
        {
          cashoutId: cashout.id,
          driverId: driver.id,
          amountEGP: totalCashout,
          vodafoneCashPhone: driver.vodafoneCashPhone,
        },
        { attempts: 3, backoff: { type: 'exponential', delay: 2000 } },
      )

      this.logger.log(`Driver ${userId}: cashout ${cashout.id} enqueued for ${totalCashout} EGP (base=${balance}, bonus=${pendingBonus})`)
    }

    return {
      cashoutId: cashout.id,
      status: 'pending',
      amountEGP: totalCashout,
      vodafoneCashPhone: maskPhone(driver.vodafoneCashPhone),
      paymobReferenceId: null,
    }
  }

  // ─── Story 6.5: Earnings Dashboard ──────────────────────────────────────────

  /**
   * Get the driver's earnings summary and paginated order list for a period.
   *
   * Only orders with status=delivered that are assigned to this driver are included.
   * All financial calculations happen server-side.
   *
   * @param userId  - Firebase UID of the authenticated driver
   * @param period  - 'today' | 'week' | 'month'
   * @param page    - 1-indexed page number (default 1)
   * @param pageSize - rows per page (default 20, max 50)
   */
  async getEarnings(
    userId: string,
    period: DriverEarningsPeriod,
    page: number = 1,
    pageSize: number = 20,
  ): Promise<DriverEarningsResponse> {
    const driver = await this.prisma.driver.findUnique({ where: { userId } })
    if (!driver) {
      throw new BadRequestException({ message: 'حساب السائق غير موجود', code: 'DRIVER_NOT_FOUND' })
    }

    const now = new Date()
    let periodStart: Date
    if (period === 'today') {
      periodStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
    } else if (period === 'week') {
      // Monday of the current ISO week
      const dayOfWeek = now.getDay() === 0 ? 6 : now.getDay() - 1 // 0=Mon
      periodStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek, 0, 0, 0, 0)
    } else {
      // First day of the current month
      periodStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
    }

    const safePage = Math.max(1, page)
    const safePageSize = Math.min(50, Math.max(1, pageSize))

    // Count total for pagination
    const totalOrders = await this.prisma.order.count({
      where: {
        driverId: driver.id,
        status: 'delivered',
        updatedAt: { gte: periodStart },
      },
    })

    // Paginated delivered orders for this driver within the period
    const orders = await this.prisma.order.findMany({
      where: {
        driverId: driver.id,
        status: 'delivered',
        updatedAt: { gte: periodStart },
      },
      orderBy: { updatedAt: 'desc' },
      skip: (safePage - 1) * safePageSize,
      take: safePageSize,
      include: {
        deliveryAddress: true,
        pickupStops: {
          include: { merchant: true },
          orderBy: { stopOrder: 'asc' },
          take: 1,
        },
      },
    })

    // Aggregate totals over the full period (not just the current page)
    const allDelivered = await this.prisma.order.findMany({
      where: {
        driverId: driver.id,
        status: 'delivered',
        updatedAt: { gte: periodStart },
      },
      select: { deliveryFee: true },
    })

    const periodEGP = allDelivered.reduce((sum, o) => sum + Number(o.deliveryFee), 0)
    // Distance per order is approximated as 2 km average when not stored explicitly
    const totalDistanceKm = allDelivered.length * 2

    const summary: DriverEarningsSummary = {
      periodEGP,
      completedOrders: allDelivered.length,
      totalDistanceKm,
      availableBalanceEGP: Number(driver.walletBalanceEGP),
      currency: 'EGP',
      distanceUnit: 'km',
    }

    const orderRows: DriverEarningsOrder[] = orders.map((o) => {
      const firstMerchant = o.pickupStops[0]?.merchant
      return {
        orderId: o.id,
        deliveredAt: o.updatedAt.toISOString(),
        earningsEGP: Number(o.deliveryFee),
        distanceKm: 2,
        pickupAddress: firstMerchant?.name ?? 'التاجر',
        deliveryAddress: o.deliveryAddress?.label ?? 'العميل',
        orderValueEGP: Number(o.totalAmount),
      }
    })

    return {
      summary,
      orders: orderRows,
      period,
      page: safePage,
      pageSize: safePageSize,
      totalOrders,
    }
  }

  // ─── Story 6.6: Driver Profile (Tier & Badge) ─────────────────────────────

  /**
   * Build badge metadata from a raw Prisma tier value.
   * Centralised so controller and service always agree on badge shape.
   */
  static buildBadge(tier: string): StarDriverBadge {
    if (tier === 'star') {
      return { tier: 'star', label: 'سائق نجمة', isVisible: true }
    }
    if (tier === 'vip') {
      return { tier: 'vip', label: 'سائق VIP', isVisible: true }
    }
    return { tier: 'standard', label: '', isVisible: false }
  }

  /**
   * Return the driver's current tier and badge for the profile screen.
   *
   * AC2: badge.isVisible = true when tier is 'star' or 'vip'.
   *
   * @param userId - Firebase UID of the authenticated driver
   */
  async getDriverProfile(
    userId: string,
  ): Promise<{ tier: DriverTier; badge: StarDriverBadge }> {
    const driver = await this.prisma.driver.findUnique({
      where: { userId },
      select: { tier: true },
    })
    if (!driver) {
      throw new BadRequestException({ message: 'حساب السائق غير موجود', code: 'DRIVER_NOT_FOUND' })
    }
    const tier = driver.tier as DriverTier
    return { tier, badge: DriverService.buildBadge(tier) }
  }

  // ─── Story 6.7: Tier Progression ─────────────────────────────────────────

  /**
   * Return full tier-progression metrics for the مستواك كسائق screen.
   *
   * AC1–3: Returns current tier, rating metrics, rated delivery count,
   *        completion rate, tenure, and next-tier gaps.
   *
   * @param userId - Firebase UID of the authenticated driver
   */
  async getTierProgress(userId: string): Promise<DriverTierProgressResponse> {
    const driver = await this.prisma.driver.findUnique({
      where: { userId },
      select: { id: true, tier: true, createdAt: true },
    })
    if (!driver) {
      throw new BadRequestException({ message: 'حساب السائق غير موجود', code: 'DRIVER_NOT_FOUND' })
    }

    const currentTier = driver.tier as DriverTier
    const metrics = await this.driverTierService.getTierProgressMetrics(driver.id, driver.createdAt)

    let nextTierGaps: DriverNextTierGaps | null = null

    if (currentTier === 'standard') {
      // Next tier: star — needs avg >= 4.8 over last 50 rated deliveries
      const count = metrics.ratedDeliveryCount
      const avg = metrics.rollingRating50
      nextTierGaps = {
        ratingsNeededCount: count >= STAR_PROMOTION_WINDOW ? null : STAR_PROMOTION_WINDOW - count,
        ratingGap: avg !== null ? Math.max(0, STAR_PROMOTION_THRESHOLD - avg) : STAR_PROMOTION_THRESHOLD,
        completionRateGap: null,
        tenureMonthsGap: null,
      }
    } else if (currentTier === 'star') {
      // Next tier: VIP — needs avg >= 4.9/200 + completion >= 95% + tenure >= 3mo
      const count = metrics.ratedDeliveryCount
      const avg = metrics.rollingRating200
      nextTierGaps = {
        ratingsNeededCount: count >= VIP_PROMOTION_WINDOW ? null : VIP_PROMOTION_WINDOW - count,
        ratingGap: avg !== null ? Math.max(0, VIP_PROMOTION_THRESHOLD - avg) : VIP_PROMOTION_THRESHOLD,
        completionRateGap: Math.max(0, VIP_COMPLETION_RATE_THRESHOLD - metrics.completionRate),
        tenureMonthsGap: Math.max(0, VIP_TENURE_MONTHS - metrics.tenureMonths),
      }
    }
    // VIP: nextTierGaps stays null (top tier)

    return {
      currentTier,
      rollingRating50: metrics.rollingRating50,
      rollingRating200: metrics.rollingRating200,
      ratedDeliveryCount: metrics.ratedDeliveryCount,
      completionRate: metrics.completionRate,
      tenureMonths: metrics.tenureMonths,
      nextTierGaps,
    }
  }

  // ─── Story 15-3: National ID presigned upload ────────────────────────────────

  /**
   * Generate presigned write URLs so the driver can upload documents directly
   * to GCS without routing the file bytes through the API server.
   *
   * AC4: Returns two 5-minute presigned PUT URLs — one for national ID, one for selfie.
   * The client PUTs directly to GCS; calls POST /driver/id-upload/confirm afterwards.
   *
   * @param userId - Firebase UID of the authenticated driver
   */
  async getIdUploadPresignedUrls(userId: string): Promise<{
    nationalIdUploadUrl: string
    selfieUploadUrl: string
    nationalIdObjectKey: string
    selfieObjectKey: string
  }> {
    const driver = await this.prisma.driver.findUnique({ where: { userId } })
    if (!driver) {
      throw new BadRequestException({ message: 'حساب السائق غير موجود', code: 'DRIVER_NOT_FOUND' })
    }

    const nationalIdObjectKey = `drivers/${userId}/national-id.jpg`
    const selfieObjectKey = `drivers/${userId}/selfie.jpg`

    const [nationalIdUploadUrl, selfieUploadUrl] = await Promise.all([
      this.storage.generatePresignedWriteUrl(nationalIdObjectKey, 300, 'image/jpeg'),
      this.storage.generatePresignedWriteUrl(selfieObjectKey, 300, 'image/jpeg'),
    ])

    return { nationalIdUploadUrl, selfieUploadUrl, nationalIdObjectKey, selfieObjectKey }
  }

  /**
   * After the driver has PUT files to GCS using the presigned URLs, call this
   * to persist the object keys and set is_verified = false pending admin review.
   *
   * AC5: Persists object keys; resets verification status.
   *
   * @param userId - Firebase UID of the authenticated driver
   */
  async confirmIdUpload(userId: string): Promise<{ submitted: boolean }> {
    const driver = await this.prisma.driver.findUnique({ where: { userId } })
    if (!driver) {
      throw new BadRequestException({ message: 'حساب السائق غير موجود', code: 'DRIVER_NOT_FOUND' })
    }

    const nationalIdObjectKey = `drivers/${userId}/national-id.jpg`
    const selfieObjectKey = `drivers/${userId}/selfie.jpg`

    await this.prisma.driver.update({
      where: { id: driver.id },
      data: { nationalIdObjectKey, selfieObjectKey, isVerified: false },
    })

    this.logger.log(`Driver ${userId}: ID upload confirmed via presign path — awaiting admin review`)
    return { submitted: true }
  }
}
