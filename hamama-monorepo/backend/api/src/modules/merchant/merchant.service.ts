import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { FcmService } from '../fcm/fcm.service'
import { SmsService } from '../sms/sms.service'
import type { ApproveMerchantDto } from './dto/approve-merchant.dto'
import type { RejectMerchantDto } from './dto/reject-merchant.dto'
import { MerchantApprovalRejectionReason, REJECTION_REASON_LABELS } from '@hamama/shared-types'
import type { MerchantApprovalApplication, UpdateDeliveryFeeRequest, UpdateDeliveryFeeResponse } from '@hamama/shared-types'

// FCM notification messages — Arabic (ar-EG) — Story 2.4 AC2, AC3
const FCM_APPROVE_TITLE = 'حمامة 🎉'
const FCM_APPROVE_BODY = 'مبروك! محلك اتفعّل على حمامة — ابدأ تستقبل أوردرات!'
const FCM_REJECT_TITLE = 'تحديث على طلب المحل'

// SMS notification messages — Story 9.2 AC2, AC3
const SMS_APPROVE_BODY = 'حمامة: مبروك! محلك اتفعّل — ابدأ تستقبل أوردرات دلوقتي!'

/** @deprecated Use MerchantApprovalApplication from @hamama/shared-types */
export type PendingMerchant = MerchantApprovalApplication

// Raw query row shape returned by PostgreSQL
interface PendingMerchantRow {
  id: string
  name: string
  userId: string
  phone: string
  neighborhoodId: string
  createdAt: Date
  lat: number | null
  lng: number | null
  productCount: bigint
  category: string | null
  fieldAgentId: string | null
  fieldAgentPhone: string | null
}

/**
 * MerchantService — Story 9.2 (extends Story 2.4)
 *
 * Business logic for:
 *  - Listing pending merchant applications with full context (AC1)
 *  - Approving a merchant (set is_active = true + audit log + FCM + SMS) (AC2)
 *  - Rejecting a merchant (audit log + FCM + SMS, reason required via enum) (AC3/AC4)
 */
@Injectable()
export class MerchantService {
  private readonly logger = new Logger(MerchantService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcm: FcmService,
    private readonly sms: SmsService,
  ) {}

  // ── List Pending Merchants ─────────────────────────────────────────────────

  /**
   * Returns all pending merchant applications enriched with:
   * - GPS coordinates (lat/lng from PostGIS)
   * - Primary product category
   * - Product count
   * - Onboarding field agent phone
   *
   * AC1: All these fields appear in the Admin Dashboard approval queue.
   */
  async getPendingMerchants(): Promise<MerchantApprovalApplication[]> {
    const rows = await this.prisma.$queryRaw<PendingMerchantRow[]>`
      SELECT
        m.id,
        m.name,
        m.user_id                                            AS "userId",
        u.phone,
        m.neighborhood_id                                    AS "neighborhoodId",
        m.created_at                                         AS "createdAt",
        ST_Y(m.gps_location::geometry)                       AS lat,
        ST_X(m.gps_location::geometry)                       AS lng,
        (SELECT COUNT(*)::bigint
           FROM products p WHERE p.merchant_id = m.id)       AS "productCount",
        (SELECT p.category
           FROM products p WHERE p.merchant_id = m.id
           ORDER BY p.created_at ASC LIMIT 1)                AS category,
        m.field_agent_id                                     AS "fieldAgentId",
        fa.phone                                             AS "fieldAgentPhone"
      FROM  merchants m
      INNER JOIN users u  ON u.id  = m.user_id
      LEFT  JOIN users fa ON fa.id = m.field_agent_id
      WHERE m.is_active = false
      ORDER BY m.created_at ASC
    `

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      userId: r.userId,
      phone: r.phone,
      neighborhoodId: r.neighborhoodId,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
      lat: r.lat ?? null,
      lng: r.lng ?? null,
      productCount: Number(r.productCount),
      category: r.category ?? null,
      fieldAgentId: r.fieldAgentId ?? null,
      fieldAgentPhone: r.fieldAgentPhone ?? null,
    }))
  }

  // ── Approve Merchant ───────────────────────────────────────────────────────

  /**
   * Approves a pending merchant application.
   * AC2: Sets is_active = true, writes audit log, sends FCM + SMS notification.
   *
   * @param merchantId  - Merchant.id (UUID)
   * @param adminUserId - Admin User.id performing the action (from Firebase token)
   * @param dto         - Optional internal note
   */
  async approveMerchant(
    merchantId: string,
    adminUserId: string,
    dto: ApproveMerchantDto,
  ): Promise<void> {
    // 1. Find merchant — must exist and be pending
    const merchant = await this.prisma.merchant.findUnique({
      where: { id: merchantId },
      include: { user: { select: { id: true, phone: true, fcmToken: true } } },
    })

    if (!merchant) {
      throw new NotFoundException({
        message: 'المحل غير موجود',
        code: 'MERCHANT_NOT_FOUND',
      })
    }

    if (merchant.isActive) {
      throw new ConflictException({
        message: 'المحل مفعّل بالفعل',
        code: 'MERCHANT_ALREADY_ACTIVE',
      })
    }

    // 2. Activate merchant + write audit log in a transaction
    await this.prisma.$transaction([
      this.prisma.merchant.update({
        where: { id: merchantId },
        data: { isActive: true },
      }),
      this.prisma.auditLog.create({
        data: {
          action: 'merchant_approved',
          entityType: 'merchant',
          entityId: merchantId,
          performedBy: adminUserId,
          notes: dto.note ?? null,
        },
      }),
    ])

    this.logger.log(`Merchant ${merchantId} approved by admin ${adminUserId}`)

    // 3. Send FCM push notification (graceful — never throws)
    await this.fcm.sendToToken(
      merchant.user.fcmToken,
      FCM_APPROVE_TITLE,
      FCM_APPROVE_BODY,
    )

    // 4. Send SMS notification — AC2
    await this.sms.sendMerchantNotification(merchant.user.phone, SMS_APPROVE_BODY)
  }

  // ── Reject Merchant ────────────────────────────────────────────────────────

  /**
   * Rejects a pending merchant application.
   * AC3: Writes immutable audit log with admin ID + timestamp + reason. Sends FCM + SMS.
   * AC4: Reason is a required enum value — validated by DTO.
   *
   * @param merchantId  - Merchant.id (UUID)
   * @param adminUserId - Admin User.id performing the action
   * @param dto         - Required rejection reason (enum)
   */
  async rejectMerchant(
    merchantId: string,
    adminUserId: string,
    dto: RejectMerchantDto,
  ): Promise<void> {
    // 1. Find merchant — must exist
    const merchant = await this.prisma.merchant.findUnique({
      where: { id: merchantId },
      include: { user: { select: { id: true, phone: true, fcmToken: true } } },
    })

    if (!merchant) {
      throw new NotFoundException({
        message: 'المحل غير موجود',
        code: 'MERCHANT_NOT_FOUND',
      })
    }

    if (merchant.isActive) {
      throw new ConflictException({
        message: 'لا يمكن رفض محل مفعّل — يجب إلغاء التفعيل أولاً',
        code: 'MERCHANT_ALREADY_ACTIVE',
      })
    }

    const reasonLabel =
      REJECTION_REASON_LABELS[dto.reason as MerchantApprovalRejectionReason] ?? dto.reason

    // 2. Write immutable audit log (merchant stays is_active = false)
    await this.prisma.auditLog.create({
      data: {
        action: 'merchant_rejected',
        entityType: 'merchant',
        entityId: merchantId,
        performedBy: adminUserId,
        notes: dto.reason,
      },
    })

    this.logger.log(`Merchant ${merchantId} rejected by admin ${adminUserId} — reason: ${dto.reason}`)

    // 3. Send FCM push notification with Arabic reason label (graceful — never throws)
    await this.fcm.sendToToken(
      merchant.user.fcmToken,
      FCM_REJECT_TITLE,
      `طلب المحل اتراجع من الإدارة — ${reasonLabel}`,
    )

    // 4. Send SMS notification with reason — AC3
    await this.sms.sendMerchantNotification(
      merchant.user.phone,
      `حمامة: للأسف طلب تسجيل محلك اترفض — ${reasonLabel}. للاستفسار تواصل مع الدعم.`,
    )
  }

  // ── Update Delivery Fee Config — Story 15-1 ────────────────────────────────

  /**
   * Update per-merchant delivery fee configuration.
   * PATCH /api/v1/admin/merchants/:id/delivery-fee
   */
  async updateDeliveryFee(
    merchantId: string,
    dto: UpdateDeliveryFeeRequest,
  ): Promise<UpdateDeliveryFeeResponse> {
    if (dto.deliveryFeeValue <= 0) {
      throw new BadRequestException({ message: 'deliveryFeeValue must be > 0', code: 'INVALID_FEE_VALUE' })
    }
    if (dto.deliveryFeeType === 'percent' && dto.deliveryFeeValue > 100) {
      throw new BadRequestException({ message: 'Percentage fee cannot exceed 100', code: 'INVALID_FEE_VALUE' })
    }

    const existing = await this.prisma.merchant.findUnique({ where: { id: merchantId } })
    if (!existing) {
      throw new NotFoundException({ message: 'المحل غير موجود', code: 'MERCHANT_NOT_FOUND' })
    }

    await this.prisma.$executeRaw`
      UPDATE merchants
      SET delivery_fee_type  = ${dto.deliveryFeeType},
          delivery_fee_value = ${dto.deliveryFeeValue}
      WHERE id = ${merchantId}::uuid
    `

    return {
      ok: true,
      merchantId,
      deliveryFeeType: dto.deliveryFeeType,
      deliveryFeeValue: dto.deliveryFeeValue,
    }
  }
}
