/**
 * AdminExportService — Story 9.4: Platform Data CSV Export
 *
 * Provides:
 *   exportData() — generate CSV for orders | users | earnings
 *                  • ≤90 days → synchronous CSV with UTF-8 BOM
 *                  • >90 days → enqueue BullMQ async job
 *
 * Security guardrails:
 *   - Only admins can call this service (enforced by AdminGuard on controller).
 *   - Audit log written for every export attempt (AC5).
 *   - PII discipline: excludes paymob secrets, device tokens, delivery photos,
 *     trusted-contact phone, and any document/image URLs (AC6).
 *   - neighborhoodId filter scopes the data set (AC1).
 */
import { BadRequestException, Injectable, Logger } from '@nestjs/common'
import { InjectQueue } from '@nestjs/bullmq'
import { Queue } from 'bullmq'
import { PrismaService } from '../../prisma/prisma.service'
import type { ExportQueryDto } from './dto/export-query.dto'
import { areLocalQueuesDisabled } from '../../common/local-runtime'
import type {
  AdminExportType,
  AdminExportResponse,
} from '@hamama/shared-types'

/** Threshold above which exports are offloaded to BullMQ (AC4). */
const ASYNC_THRESHOLD_DAYS = 90

/** UTF-8 BOM prefix required for Arabic headers in Excel (AC3). */
const UTF8_BOM = '\uFEFF'

export const EXPORT_QUEUE_NAME = 'admin-export'

@Injectable()
export class AdminExportService {
  private readonly logger = new Logger(AdminExportService.name)

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(EXPORT_QUEUE_NAME) private readonly exportQueue: Queue,
  ) {}

  // ─── Public entry point ────────────────────────────────────────────────────

  async exportData(
    type: AdminExportType,
    dto: ExportQueryDto,
    adminUserId: string,
  ): Promise<AdminExportResponse> {
    const { dateFrom, dateTo } = dto

    const from = new Date(dateFrom)
    const to = new Date(dateTo)

    if (isNaN(from.getTime()) || isNaN(to.getTime()) || from > to) {
      throw new BadRequestException({
        message: 'نطاق التاريخ غير صالح',
        code: 'INVALID_DATE_RANGE',
      })
    }

    // Inclusive end-of-day for dateTo
    to.setHours(23, 59, 59, 999)

    // Story 12.8: Resolve city/neighborhood scope filter at SQL level
    const neighborhoodFilter = await this.resolveNeighborhoodFilter(dto)

    const daysDiff =
      (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)

    // ── AC5: write audit log before executing ────────────────────────────────
    await this.writeAuditLog(type, adminUserId, dto)

    // ── AC4: large range → async BullMQ job ──────────────────────────────────
    if (daysDiff > ASYNC_THRESHOLD_DAYS && !areLocalQueuesDisabled()) {
      const job = await this.exportQueue.add('csv-export', {
        type,
        dateFrom,
        dateTo,
        neighborhoodId: dto.neighborhoodId,
        cityId: dto.cityId,
        adminUserId,
      })

      return {
        async: true,
        jobId: String(job.id),
        message: 'التصدير قد يستغرق دقيقة، سيتم إشعارك عند الاكتمال',
      }
    }

    // ── Synchronous CSV generation ────────────────────────────────────────────
    const csv = await this.generateCsv(type, from, to, neighborhoodFilter)
    const filename = this.buildFilename(type, dateFrom, dateTo)

    return { async: false, csv, filename }
  }

  /**
   * Story 12.8: Resolve the Prisma neighborhoodId WHERE clause based on the
   * report scope (platform | city | neighborhood).
   * Always enforced at SQL level — never in-memory post-fetch.
   */
  private async resolveNeighborhoodFilter(
    dto: ExportQueryDto,
  ): Promise<{ neighborhoodId?: string | { in: string[] } }> {
    if (dto.neighborhoodId) {
      // Most specific scope: single neighborhood
      return { neighborhoodId: dto.neighborhoodId }
    }
    if (dto.cityId) {
      // City scope: resolve all neighborhoods in this city
      const neighborhoods = await this.prisma.neighborhood.findMany({
        where: { cityId: dto.cityId },
        select: { id: true },
      })
      if (neighborhoods.length === 0) return {}
      return { neighborhoodId: { in: neighborhoods.map((n) => n.id) } }
    }
    return {} // Platform scope
  }

  // ─── CSV generators ────────────────────────────────────────────────────────

  async generateCsv(
    type: AdminExportType,
    from: Date,
    to: Date,
    neighborhoodFilter: { neighborhoodId?: string | { in: string[] } } = {},
  ): Promise<string> {
    switch (type) {
      case 'orders':
        return this.generateOrdersCsv(from, to, neighborhoodFilter)
      case 'users':
        return this.generateUsersCsv(from, to, neighborhoodFilter)
      case 'earnings':
        return this.generateEarningsCsv(from, to, neighborhoodFilter)
    }
  }

  // ─── Orders CSV (AC2, AC6) ─────────────────────────────────────────────────

  private async generateOrdersCsv(
    from: Date,
    to: Date,
    neighborhoodFilter: { neighborhoodId?: string | { in: string[] } } = {},
  ): Promise<string> {
    const where = {
      createdAt: { gte: from, lte: to },
      ...neighborhoodFilter,
    }

    const orders = await this.prisma.order.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        status: true,
        createdAt: true,
        totalAmount: true,
        deliveryFee: true,
        paymentMethod: true,
        paymentStatus: true,
        neighborhood: { select: { displayNameAr: true } },
        // Mask customer phone — expose last 4 digits only (AC6 PII discipline)
        customer: { select: { phone: true } },
        driver: { select: { firstName: true } },
      },
    })

    const headers = [
      'رقم الطلب',
      'تاريخ الإنشاء',
      'الحالة',
      'الحي',
      'هاتف العميل',
      'اسم السائق',
      'إجمالي الطلب (ج.م)',
      'رسوم التوصيل (ج.م)',
      'طريقة الدفع',
      'حالة الدفع',
    ]

    const rows = orders.map((o) => [
      o.id,
      o.createdAt.toISOString(),
      o.status,
      o.neighborhood.displayNameAr,
      maskPhone(o.customer.phone),
      o.driver?.firstName ?? '',
      o.totalAmount.toString(),
      o.deliveryFee.toString(),
      o.paymentMethod,
      o.paymentStatus ?? '',
    ])

    return buildCsvString(headers, rows)
  }

  // ─── Users CSV (AC2, AC6) ──────────────────────────────────────────────────

  private async generateUsersCsv(
    from: Date,
    to: Date,
    neighborhoodFilter: { neighborhoodId?: string | { in: string[] } } = {},
  ): Promise<string> {
    const where = {
      createdAt: { gte: from, lte: to },
      ...neighborhoodFilter,
      deletedAt: null, // never export soft-deleted accounts
    }

    const users = await this.prisma.user.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        role: true,
        phone: true,
        accountStatus: true,
        createdAt: true,
        neighborhood: { select: { displayNameAr: true } },
        // Excluded: fcmToken, trustedContactPhone, consentVersion,
        //           paymob fields, Firebase UID (id = internal DB UUID)
      },
    })

    const headers = [
      'المعرّف الداخلي',
      'الدور',
      'هاتف (مُخفى)',
      'الحي',
      'تاريخ التسجيل',
      'حالة الحساب',
    ]

    const rows = users.map((u) => [
      u.id,
      u.role,
      maskPhone(u.phone),
      u.neighborhood.displayNameAr,
      u.createdAt.toISOString(),
      u.accountStatus,
    ])

    return buildCsvString(headers, rows)
  }

  // ─── Earnings CSV (AC2, AC6) ───────────────────────────────────────────────

  private async generateEarningsCsv(
    from: Date,
    to: Date,
    neighborhoodFilter: { neighborhoodId?: string | { in: string[] } } = {},
  ): Promise<string> {
    const where = {
      status: 'delivered' as const,
      createdAt: { gte: from, lte: to },
      ...neighborhoodFilter,
    }

    const orders = await this.prisma.order.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        createdAt: true,
        totalAmount: true,
        deliveryFee: true,
        paymentMethod: true,
        neighborhood: { select: { displayNameAr: true } },
        items: {
          distinct: ['merchantId'],
          select: {
            merchantId: true,
            merchant: { select: { name: true } },
          },
        },
      },
    })

    const PLATFORM_FEE_RATE = 0.1

    const headers = [
      'رقم الطلب',
      'تاريخ التسليم',
      'الحي',
      'أسماء التجار',
      'إجمالي الطلب (ج.م)',
      'رسوم التوصيل (ج.م)',
      'عمولة المنصة (ج.م)',
      'طريقة الدفع',
    ]

    const rows = orders.map((o) => {
      const gross = Number(o.totalAmount)
      const platformFee = (gross * PLATFORM_FEE_RATE).toFixed(2)
      const merchantNames = o.items
        .map((i) => i.merchant.name)
        .join(' | ')

      return [
        o.id,
        o.createdAt.toISOString(),
        o.neighborhood.displayNameAr,
        merchantNames,
        gross.toFixed(2),
        Number(o.deliveryFee).toFixed(2),
        platformFee,
        o.paymentMethod,
      ]
    })

    return buildCsvString(headers, rows)
  }

  // ─── Audit log (AC5) ──────────────────────────────────────────────────────

  private async writeAuditLog(
    type: AdminExportType,
    adminUserId: string,
    dto: ExportQueryDto,
  ): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          action: `export_${type}`,
          entityType: 'export',
          entityId: adminUserId,   // no specific entity; reuse adminId as entity ref
          performedBy: adminUserId,
          notes: `dateFrom=${dto.dateFrom} dateTo=${dto.dateTo}${dto.neighborhoodId ? ` neighborhoodId=${dto.neighborhoodId}` : ''}`,
        },
      })
    } catch (err) {
      // Log but don't fail the export — audit is best-effort for availability
      this.logger.error(`Failed to write export audit log: ${String(err)}`)
    }
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private buildFilename(
    type: AdminExportType,
    dateFrom: string,
    dateTo: string,
  ): string {
    return `hamama_export_${type}_${dateFrom}_${dateTo}.csv`
  }
}

// ─── Pure helpers (module-private) ────────────────────────────────────────────

/** Mask phone to show only last 4 digits: +201012345678 → ******5678 */
function maskPhone(phone: string): string {
  if (phone.length <= 4) return '****'
  return '*'.repeat(phone.length - 4) + phone.slice(-4)
}

/** Build a UTF-8 BOM CSV string from headers and rows (AC3). */
function buildCsvString(headers: string[], rows: string[][]): string {
  const escape = (v: string) => {
    const s = String(v ?? '')
    // Wrap in quotes if contains comma, quote, or newline
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`
    }
    return s
  }

  const lines = [
    headers.map(escape).join(','),
    ...rows.map((row) => row.map(escape).join(',')),
  ]

  return UTF8_BOM + lines.join('\r\n')
}
