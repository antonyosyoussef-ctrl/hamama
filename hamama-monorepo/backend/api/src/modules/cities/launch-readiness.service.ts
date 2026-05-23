/**
 * LaunchReadinessService — Story 15-6: Launch Readiness Dashboard
 *
 * Readiness Score (0-100) — 5 criteria × 20 pts each:
 *   +20: ≥5 active merchants in neighborhood
 *   +20: ≥3 verified drivers in neighborhood
 *   +20: ≥50 available products in neighborhood
 *   +20: ≥3 distinct product categories in neighborhood
 *   +20: failed_delivery_policy has a published version
 *
 * Launch flow:
 *   1. Admin calls POST /admin/launch-readiness/:id/launch
 *   2. Sets neighborhood.status = 'active' + writes NeighborhoodLaunchLog
 *   3. Blasts FCM push to all users with fcmToken in that neighborhood
 *
 * Go/No-Go email uses Nodemailer SMTP (SMTP_HOST/PORT/USER/PASS env vars).
 */
import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common'
import * as nodemailer from 'nodemailer'
import { PrismaService } from '../../prisma/prisma.service'
import { FcmService } from '../fcm/fcm.service'

export interface ReadinessCriterion {
  name: string
  met: boolean
  points: number
  currentValue: number
  threshold: number
}

export interface NeighborhoodReadiness {
  neighborhoodId: string
  displayNameAr: string
  cityNameAr: string
  status: string
  score: number
  criteria: ReadinessCriterion[]
}

@Injectable()
export class LaunchReadinessService {
  private readonly logger = new Logger(LaunchReadinessService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcm: FcmService,
  ) {}

  // ─── Public API ─────────────────────────────────────────────────────────────

  async listNeighborhoodsWithReadiness(): Promise<NeighborhoodReadiness[]> {
    const neighborhoods = await this.prisma.neighborhood.findMany({
      select: {
        id: true,
        displayNameAr: true,
        status: true,
        city: { select: { nameAr: true } },
      },
      orderBy: { displayNameAr: 'asc' },
    })

    return Promise.all(
      neighborhoods.map((n) =>
        this.computeReadiness(n.id, n.displayNameAr, n.city.nameAr, n.status),
      ),
    )
  }

  async getNeighborhoodReadiness(neighborhoodId: string): Promise<NeighborhoodReadiness> {
    const n = await this.prisma.neighborhood.findUnique({
      where: { id: neighborhoodId },
      select: {
        id: true,
        displayNameAr: true,
        status: true,
        city: { select: { nameAr: true } },
      },
    })
    if (!n) {
      throw new NotFoundException({
        message: 'الحي غير موجود',
        code: 'NEIGHBORHOOD_NOT_FOUND',
      })
    }
    return this.computeReadiness(n.id, n.displayNameAr, n.city.nameAr, n.status)
  }

  async launchNeighborhood(
    neighborhoodId: string,
    adminId: string,
  ): Promise<{ data: NeighborhoodReadiness }> {
    const n = await this.prisma.neighborhood.findUnique({
      where: { id: neighborhoodId },
      select: {
        id: true,
        displayNameAr: true,
        status: true,
        city: { select: { nameAr: true } },
      },
    })
    if (!n) {
      throw new NotFoundException({
        message: 'الحي غير موجود',
        code: 'NEIGHBORHOOD_NOT_FOUND',
      })
    }
    if (n.status === 'active') {
      throw new BadRequestException({
        message: 'الحي مطلق بالفعل',
        code: 'ALREADY_ACTIVE',
      })
    }

    const [merchantCount, driverCount, productCount] = await Promise.all([
      this.prisma.merchant.count({ where: { neighborhoodId, isActive: true } }),
      this.prisma.driver.count({ where: { neighborhoodId, isVerified: true } }),
      this.prisma.product.count({ where: { neighborhoodId, isAvailable: true } }),
    ])

    await this.prisma.$transaction([
      this.prisma.neighborhood.update({
        where: { id: neighborhoodId },
        data: { status: 'active' },
      }),
      this.prisma.neighborhoodLaunchLog.create({
        data: {
          neighborhoodId,
          launchedBy: adminId,
          merchantCount,
          driverCount,
          productCount,
          waitlistNotified: false,
        },
      }),
    ])

    // Fire-and-forget FCM blast
    this.blastFcmToNeighborhood(neighborhoodId, n.displayNameAr).catch((e) =>
      this.logger.error('FCM blast failed', e),
    )

    const readiness = await this.computeReadiness(
      n.id,
      n.displayNameAr,
      n.city.nameAr,
      'active',
    )
    return { data: readiness }
  }

  async suspendNeighborhood(
    neighborhoodId: string,
    _adminId: string,
  ): Promise<{ data: NeighborhoodReadiness }> {
    const n = await this.prisma.neighborhood.findUnique({
      where: { id: neighborhoodId },
      select: {
        id: true,
        displayNameAr: true,
        status: true,
        city: { select: { nameAr: true } },
      },
    })
    if (!n) {
      throw new NotFoundException({
        message: 'الحي غير موجود',
        code: 'NEIGHBORHOOD_NOT_FOUND',
      })
    }

    await this.prisma.neighborhood.update({
      where: { id: neighborhoodId },
      data: { status: 'suspended' },
    })

    const readiness = await this.computeReadiness(
      n.id,
      n.displayNameAr,
      n.city.nameAr,
      'suspended',
    )
    return { data: readiness }
  }

  async sendGoNoGoEmail(
    neighborhoodId: string,
    decision: 'go' | 'no-go',
    recipientEmail: string,
  ): Promise<{ sent: boolean }> {
    const readiness = await this.getNeighborhoodReadiness(neighborhoodId)
    const label = decision === 'go' ? '✅ Go' : '❌ No-Go'
    const subject = `${label}: ${readiness.displayNameAr} — نقاط جاهزية الإطلاق: ${readiness.score}/100`

    const criteriaRows = readiness.criteria
      .map(
        (c) =>
          `<tr>
            <td style="padding:8px;border:1px solid #ddd">${c.name}</td>
            <td style="padding:8px;border:1px solid #ddd;text-align:center">${c.currentValue} / ${c.threshold}</td>
            <td style="padding:8px;border:1px solid #ddd;text-align:center">${c.met ? '✅' : '❌'}</td>
            <td style="padding:8px;border:1px solid #ddd;text-align:center">${c.points} نقطة</td>
          </tr>`,
      )
      .join('')

    const html = `<div dir="rtl" style="font-family:sans-serif;max-width:600px">
      <h2>${subject}</h2>
      <p><strong>مدينة:</strong> ${readiness.cityNameAr}</p>
      <p><strong>حالة الحي:</strong> ${readiness.status}</p>
      <table style="width:100%;border-collapse:collapse;margin-top:16px">
        <thead>
          <tr style="background:#f3f4f6">
            <th style="padding:8px;border:1px solid #ddd;text-align:right">المعيار</th>
            <th style="padding:8px;border:1px solid #ddd">الحالي / المطلوب</th>
            <th style="padding:8px;border:1px solid #ddd">الحالة</th>
            <th style="padding:8px;border:1px solid #ddd">النقاط</th>
          </tr>
        </thead>
        <tbody>${criteriaRows}</tbody>
      </table>
      <p style="margin-top:16px;font-size:1.1em"><strong>المجموع: ${readiness.score}/100</strong></p>
    </div>`

    const smtpHost = process.env['SMTP_HOST']
    const smtpPort = parseInt(process.env['SMTP_PORT'] ?? '587', 10)
    const smtpUser = process.env['SMTP_USER']
    const smtpPass = process.env['SMTP_PASS']
    const smtpFrom = process.env['SMTP_FROM'] ?? smtpUser

    if (!smtpHost || !smtpUser || !smtpPass) {
      this.logger.warn('SMTP not configured — skipping go/no-go email')
      return { sent: false }
    }

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    })

    await transporter.sendMail({
      from: smtpFrom,
      to: recipientEmail,
      subject,
      html,
    })

    this.logger.log(
      `Go/No-Go email sent to ${recipientEmail} for neighborhood ${neighborhoodId}`,
    )
    return { sent: true }
  }

  // ─── Private helpers ─────────────────────────────────────────────────────────

  private async computeReadiness(
    neighborhoodId: string,
    displayNameAr: string,
    cityNameAr: string,
    status: string,
  ): Promise<NeighborhoodReadiness> {
    const [merchantCount, driverCount, productCount, policyPublished, distinctCategories] =
      await Promise.all([
        this.prisma.merchant.count({ where: { neighborhoodId, isActive: true } }),
        this.prisma.driver.count({ where: { neighborhoodId, isVerified: true } }),
        this.prisma.product.count({ where: { neighborhoodId, isAvailable: true } }),
        this.prisma.policyContent
          .findFirst({
            where: { key: 'failed_delivery_policy', publishedAt: { not: null } },
            select: { id: true },
          })
          .then((r) => r !== null),
        this.prisma.product
          .findMany({
            where: { neighborhoodId, isAvailable: true },
            select: { category: true },
            distinct: ['category'],
          })
          .then((rows) => rows.length),
      ])

    const criteria: ReadinessCriterion[] = [
      {
        name: 'تجار نشطون (≥5)',
        met: merchantCount >= 5,
        points: merchantCount >= 5 ? 20 : 0,
        currentValue: merchantCount,
        threshold: 5,
      },
      {
        name: 'سائقون موثقون (≥3)',
        met: driverCount >= 3,
        points: driverCount >= 3 ? 20 : 0,
        currentValue: driverCount,
        threshold: 3,
      },
      {
        name: 'منتجات متاحة (≥50)',
        met: productCount >= 50,
        points: productCount >= 50 ? 20 : 0,
        currentValue: productCount,
        threshold: 50,
      },
      {
        name: 'أصناف منتجات (≥3)',
        met: distinctCategories >= 3,
        points: distinctCategories >= 3 ? 20 : 0,
        currentValue: distinctCategories,
        threshold: 3,
      },
      {
        name: 'سياسة عدم التسليم منشورة',
        met: policyPublished,
        points: policyPublished ? 20 : 0,
        currentValue: policyPublished ? 1 : 0,
        threshold: 1,
      },
    ]

    const score = criteria.reduce((sum, c) => sum + c.points, 0)
    return { neighborhoodId, displayNameAr, cityNameAr, status, score, criteria }
  }

  private async blastFcmToNeighborhood(
    neighborhoodId: string,
    displayNameAr: string,
  ): Promise<void> {
    const users = await this.prisma.user.findMany({
      where: { neighborhoodId, fcmToken: { not: null } },
      select: { fcmToken: true },
    })

    let sent = 0
    for (const user of users) {
      const ok = await this.fcm.sendToToken(
        user.fcmToken,
        '🎉 حمامة متوفرة الآن في حيك!',
        `يسعدنا إعلامك أن خدمة حمامة أصبحت متاحة في ${displayNameAr}. اطلب الآن!`,
        { type: 'neighborhood_launched', neighborhoodId },
      )
      if (ok) sent++
    }

    this.logger.log(
      `FCM blast: ${sent}/${users.length} sent for neighborhood ${neighborhoodId}`,
    )
  }
}
