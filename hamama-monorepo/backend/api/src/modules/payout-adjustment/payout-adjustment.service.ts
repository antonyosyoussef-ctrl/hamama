/**
 * PayoutAdjustmentService — Story 9.5: Manual Payout Override with Audit Log
 *
 * Business logic for admin manual adjustments to driver or merchant balances.
 * Each adjustment is:
 *   - Applied atomically: balance update + immutable transaction record
 *   - Never overwrites existing records; always appends a new adjustment row
 *   - Followed by a push notification to the affected user
 *   - Visible in audit/history with a 'تعديل يدوي' badge
 */
import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { FcmService } from '../fcm/fcm.service'
import type {
  ManualPayoutAdjustmentRequest,
  ManualAdjustmentTransaction,
  ManualPayoutAdjustmentResponse,
  ManualAdjustmentReason,
} from '@hamama/shared-types'

/** Valid reason values — mirrored from shared-types to avoid runtime drift */
const VALID_REASONS: ManualAdjustmentReason[] = [
  'dispute_resolution',
  'data_correction',
  'goodwill',
  'penalty',
  'other',
]

/** Maximum absolute adjustment amount in EGP */
const MAX_ADJUSTMENT_EGP = 99_999.99

/** Min/max notes length */
const NOTES_MIN = 5
const NOTES_MAX = 500

@Injectable()
export class PayoutAdjustmentService {
  private readonly logger = new Logger(PayoutAdjustmentService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcm: FcmService,
  ) {}

  /**
   * Apply a manual balance adjustment to a driver or merchant account.
   *
   * AC2: Secondary confirmation already handled client-side; this method
   *      applies the validated, confirmed adjustment.
   * AC3: Writes immutable ManualPayoutAdjustment transaction row.
   * AC4: Updates the target's walletBalanceEGP atomically.
   * AC5: Sends push notification to affected user.
   * AC7: AdminGuard on the controller guarantees only admins reach this method.
   */
  async applyAdjustment(
    adminUid: string,
    dto: ManualPayoutAdjustmentRequest,
  ): Promise<ManualPayoutAdjustmentResponse> {
    // ── Input validation ──────────────────────────────────────────────────────

    if (!VALID_REASONS.includes(dto.reason)) {
      throw new BadRequestException({
        message: 'سبب التعديل غير صحيح',
        code: 'INVALID_REASON',
      })
    }

    if (dto.amountEGP === 0) {
      throw new BadRequestException({
        message: 'مبلغ التعديل لا يمكن أن يكون صفراً',
        code: 'ZERO_AMOUNT',
      })
    }

    if (Math.abs(dto.amountEGP) > MAX_ADJUSTMENT_EGP) {
      throw new BadRequestException({
        message: `المبلغ يتجاوز الحد الأقصى المسموح به (${MAX_ADJUSTMENT_EGP} جنيه)`,
        code: 'AMOUNT_EXCEEDS_LIMIT',
      })
    }

    const trimmedNotes = dto.notes?.trim() ?? ''
    if (trimmedNotes.length < NOTES_MIN || trimmedNotes.length > NOTES_MAX) {
      throw new BadRequestException({
        message: `الملاحظات يجب أن تكون بين ${NOTES_MIN} و${NOTES_MAX} حرفاً`,
        code: 'INVALID_NOTES_LENGTH',
      })
    }

    // ── Resolve admin internal User.id from Firebase UID ─────────────────────

    const adminUser = await this.prisma.user.findUnique({
      where: { id: adminUid },
      select: { id: true, role: true },
    })
    if (!adminUser || adminUser.role !== 'admin') {
      throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' })
    }

    // ── Apply adjustment based on target type ─────────────────────────────────

    if (dto.targetType === 'driver') {
      return this.applyDriverAdjustment(adminUser.id, dto, trimmedNotes)
    }
    return this.applyMerchantAdjustment(adminUser.id, dto, trimmedNotes)
  }

  // ── Driver adjustment ────────────────────────────────────────────────────────

  private async applyDriverAdjustment(
    adminId: string,
    dto: ManualPayoutAdjustmentRequest,
    notes: string,
  ): Promise<ManualPayoutAdjustmentResponse> {
    const driver = await this.prisma.driver.findUnique({
      where: { id: dto.targetId },
      include: { user: { select: { id: true, fcmToken: true } } },
    })
    if (!driver) {
      throw new NotFoundException({ message: 'السائق غير موجود', code: 'DRIVER_NOT_FOUND' })
    }

    const currentBalance = Number(driver.walletBalanceEGP)
    const newBalance = +(currentBalance + dto.amountEGP).toFixed(2)

    // Atomic: update driver balance + insert adjustment record
    const [adjustment] = await this.prisma.$transaction([
      this.prisma.manualPayoutAdjustment.create({
        data: {
          targetType: 'driver',
          targetId: driver.id,
          adminId,
          amountEGP: dto.amountEGP,
          reason: dto.reason,
          notes,
          newBalanceEGP: newBalance,
        },
      }),
      this.prisma.driver.update({
        where: { id: driver.id },
        data: { walletBalanceEGP: newBalance },
      }),
    ])

    this.logger.log(
      `Manual adjustment applied — driver ${driver.id}, amount ${dto.amountEGP} EGP, new balance ${newBalance} EGP, admin ${adminId}`,
    )

    // Non-blocking notification — catch errors to avoid unhandled rejection
    this.fcm.sendToToken(
      driver.user.fcmToken,
      'تعديل رصيد',
      'تم تعديل رصيدك - تواصل مع الدعم إذا كان في سؤال',
      { type: 'manual_adjustment', adjustmentId: adjustment.id },
    ).catch((err: unknown) => {
      this.logger.warn(`FCM notification failed for driver ${driver.id}: ${(err as Error)?.message}`)
    })

    return { transaction: this.toTransactionDto(adjustment) }
  }

  // ── Merchant adjustment ──────────────────────────────────────────────────────

  private async applyMerchantAdjustment(
    adminId: string,
    dto: ManualPayoutAdjustmentRequest,
    notes: string,
  ): Promise<ManualPayoutAdjustmentResponse> {
    const merchant = await this.prisma.merchant.findUnique({
      where: { id: dto.targetId },
      include: { user: { select: { id: true, fcmToken: true } } },
    })
    if (!merchant) {
      throw new NotFoundException({ message: 'المتجر غير موجود', code: 'MERCHANT_NOT_FOUND' })
    }

    const currentBalance = Number(merchant.walletBalanceEGP)
    const newBalance = +(currentBalance + dto.amountEGP).toFixed(2)

    const [adjustment] = await this.prisma.$transaction([
      this.prisma.manualPayoutAdjustment.create({
        data: {
          targetType: 'merchant',
          targetId: merchant.id,
          adminId,
          amountEGP: dto.amountEGP,
          reason: dto.reason,
          notes,
          newBalanceEGP: newBalance,
        },
      }),
      this.prisma.merchant.update({
        where: { id: merchant.id },
        data: { walletBalanceEGP: newBalance },
      }),
    ])

    this.logger.log(
      `Manual adjustment applied — merchant ${merchant.id}, amount ${dto.amountEGP} EGP, new balance ${newBalance} EGP, admin ${adminId}`,
    )

    this.fcm.sendToToken(
      merchant.user.fcmToken,
      'تعديل أرباح',
      'تم تعديل رصيدك - تواصل مع الدعم إذا كان في سؤال',
      { type: 'manual_adjustment', adjustmentId: adjustment.id },
    ).catch((err: unknown) => {
      this.logger.warn(`FCM notification failed for merchant ${merchant.id}: ${(err as Error)?.message}`)
    })

    return { transaction: this.toTransactionDto(adjustment) }
  }

  // ── History query ────────────────────────────────────────────────────────────

  /**
   * Returns the adjustment history for a given target, most-recent first.
   * Used to render the yellow 'تعديل يدوي' badge in the audit trail (AC6).
   */
  async getAdjustmentHistory(
    targetType: 'driver' | 'merchant',
    targetId: string,
  ): Promise<ManualAdjustmentTransaction[]> {
    const rows = await this.prisma.manualPayoutAdjustment.findMany({
      where: { targetType, targetId },
      orderBy: { createdAt: 'desc' },
    })
    return rows.map(r => this.toTransactionDto(r))
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────

  private toTransactionDto(row: {
    id: string
    targetType: string
    targetId: string
    adminId: string
    amountEGP: { toString(): string }
    reason: string
    notes: string
    newBalanceEGP: { toString(): string }
    createdAt: Date
  }): ManualAdjustmentTransaction {
    return {
      id: row.id,
      targetType: row.targetType as ManualAdjustmentTransaction['targetType'],
      targetId: row.targetId,
      adminId: row.adminId,
      amountEGP: Number(row.amountEGP),
      reason: row.reason as ManualAdjustmentTransaction['reason'],
      notes: row.notes,
      newBalanceEGP: Number(row.newBalanceEGP),
      createdAt: row.createdAt.toISOString(),
    }
  }
}
