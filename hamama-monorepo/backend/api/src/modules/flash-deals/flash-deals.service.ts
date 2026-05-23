/**
 * FlashDealsService — Story 11.5: عروض فلاش
 *
 * Handles:
 *   - Create flash deal (max 3 active per merchant)
 *   - List merchant's deals
 *   - Cancel a deal early
 *   - Get active deals for customer's neighborhood
 *   - Cron: every 5 min, expire deals whose expiresAt has passed
 *   - FCM topic notification on deal creation
 *   - Price resolution at order checkout
 */
import {
  Injectable,
  Logger,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common'
import { Cron } from '@nestjs/schedule'
import { PrismaService } from '../../prisma/prisma.service'
import { FcmService } from '../fcm/fcm.service'
import type { FlashDeal, CreateFlashDealRequest } from '@hamama/shared-types'

const MAX_ACTIVE_DEALS = 3
const VALID_DURATIONS_HOURS = [1, 2, 4, 8] as const

@Injectable()
export class FlashDealsService {
  private readonly logger = new Logger(FlashDealsService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcmService: FcmService,
  ) {}

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private mapDeal(deal: {
    id: string
    merchantId: string
    merchant: { name: string; neighborhoodId: string }
    productId: string
    product: { name: string }
    discountPercent: number
    originalPrice: { toNumber: () => number } | number
    dealPrice: { toNumber: () => number } | number
    note: string | null
    status: string
    startsAt: Date
    expiresAt: Date
    createdAt: Date
  }): FlashDeal {
    return {
      id: deal.id,
      merchantId: deal.merchantId,
      merchantName: deal.merchant.name,
      productId: deal.productId,
      productName: deal.product.name,
      discountPercent: deal.discountPercent,
      originalPrice: typeof deal.originalPrice === 'number' ? deal.originalPrice : deal.originalPrice.toNumber(),
      dealPrice: typeof deal.dealPrice === 'number' ? deal.dealPrice : deal.dealPrice.toNumber(),
      note: deal.note,
      status: deal.status as FlashDeal['status'],
      startsAt: deal.startsAt.toISOString(),
      expiresAt: deal.expiresAt.toISOString(),
      createdAt: deal.createdAt.toISOString(),
    }
  }

  private dealInclude = {
    merchant: { select: { name: true, neighborhoodId: true } },
    product: { select: { name: true } },
  }

  // ─── Merchant: create deal ────────────────────────────────────────────────

  async createDeal(merchantUserId: string, dto: CreateFlashDealRequest): Promise<FlashDeal> {
    // Validate discount range
    if (dto.discountPercent < 10 || dto.discountPercent > 70) {
      throw new BadRequestException({
        message: 'الخصم يجب أن يكون بين 10% و70%',
        code: 'INVALID_DISCOUNT_PERCENT',
      })
    }

    // Validate duration
    if (!(VALID_DURATIONS_HOURS as readonly number[]).includes(dto.durationHours)) {
      throw new BadRequestException({
        message: 'المدة يجب أن تكون 1 أو 2 أو 4 أو 8 ساعات',
        code: 'INVALID_DURATION_HOURS',
      })
    }

    // Validate note length
    if (dto.note && dto.note.length > 60) {
      throw new BadRequestException({
        message: 'الملاحظة يجب أن لا تتجاوز 60 حرف',
        code: 'NOTE_TOO_LONG',
      })
    }

    // Resolve merchant
    const merchant = await this.prisma.merchant.findFirst({
      where: { userId: merchantUserId, isActive: true },
      select: { id: true, name: true, neighborhoodId: true },
    })
    if (!merchant) {
      throw new NotFoundException({ message: 'المحل غير موجود', code: 'MERCHANT_NOT_FOUND' })
    }

    // Check max 3 active deals
    const activeCount = await this.prisma.flashDeal.count({
      where: { merchantId: merchant.id, status: 'active' },
    })
    if (activeCount >= MAX_ACTIVE_DEALS) {
      throw new BadRequestException({
        message: 'الحد الأقصى 3 عروض نشطة في نفس الوقت',
        code: 'MAX_ACTIVE_DEALS_REACHED',
      })
    }

    // Resolve product + price
    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, merchantId: merchant.id, isAvailable: true },
      select: { id: true, name: true, price: true },
    })
    if (!product) {
      throw new NotFoundException({ message: 'المنتج غير موجود', code: 'PRODUCT_NOT_FOUND' })
    }

    const originalPrice = product.price.toNumber()
    const dealPrice = parseFloat((originalPrice * (1 - dto.discountPercent / 100)).toFixed(2))

    const now = new Date()
    const expiresAt = new Date(now.getTime() + dto.durationHours * 60 * 60 * 1000)

    const deal = await this.prisma.flashDeal.create({
      data: {
        merchantId: merchant.id,
        productId: product.id,
        discountPercent: dto.discountPercent,
        originalPrice,
        dealPrice,
        note: dto.note ?? null,
        status: 'active',
        startsAt: now,
        expiresAt,
      },
      include: this.dealInclude,
    })

    // FCM topic notification — fire and forget
    const topic = `neighborhood_${merchant.neighborhoodId}_customers`
    const durationLabel = `${dto.durationHours} ساعة`
    this.fcmService
      .sendToTopic(
        topic,
        `عرض فلاش 🔥 — ${product.name}`,
        `${product.name} بخصم ${dto.discountPercent}% لمدة ${durationLabel} فقط!`,
        { type: 'flash_deal', dealId: deal.id, productId: product.id },
      )
      .catch((err) => this.logger.warn(`FCM topic send failed: ${String(err)}`))

    return this.mapDeal(deal)
  }

  // ─── Merchant: list own deals ─────────────────────────────────────────────

  async getMerchantDeals(merchantUserId: string): Promise<FlashDeal[]> {
    const merchant = await this.prisma.merchant.findFirst({
      where: { userId: merchantUserId },
      select: { id: true },
    })
    if (!merchant) return []

    const deals = await this.prisma.flashDeal.findMany({
      where: { merchantId: merchant.id },
      include: this.dealInclude,
      orderBy: { createdAt: 'desc' },
    })

    return deals.map((d) => this.mapDeal(d))
  }

  // ─── Merchant: cancel deal early ─────────────────────────────────────────

  async cancelDeal(merchantUserId: string, dealId: string): Promise<FlashDeal> {
    const merchant = await this.prisma.merchant.findFirst({
      where: { userId: merchantUserId },
      select: { id: true },
    })
    if (!merchant) {
      throw new NotFoundException({ message: 'المحل غير موجود', code: 'MERCHANT_NOT_FOUND' })
    }

    const deal = await this.prisma.flashDeal.findFirst({
      where: { id: dealId },
      include: this.dealInclude,
    })

    if (!deal) {
      throw new NotFoundException({ message: 'العرض غير موجود', code: 'DEAL_NOT_FOUND' })
    }

    if (deal.merchantId !== merchant.id) {
      throw new ForbiddenException({
        message: 'مش مسموح',
        code: 'FORBIDDEN',
      })
    }

    if (deal.status !== 'active') {
      throw new BadRequestException({
        message: 'العرض مش نشط',
        code: 'DEAL_NOT_ACTIVE',
      })
    }

    const updated = await this.prisma.flashDeal.update({
      where: { id: dealId },
      data: { status: 'cancelled' },
      include: this.dealInclude,
    })

    return this.mapDeal(updated)
  }

  // ─── Customer: active deals in neighborhood ───────────────────────────────

  async getActiveDealsForNeighborhood(neighborhoodId: string): Promise<FlashDeal[]> {
    const now = new Date()
    const deals = await this.prisma.flashDeal.findMany({
      where: {
        status: 'active',
        expiresAt: { gt: now },
        merchant: { neighborhoodId, isActive: true },
      },
      include: this.dealInclude,
      orderBy: { createdAt: 'desc' },
    })

    return deals.map((d) => this.mapDeal(d))
  }

  // ─── Checkout: resolve deal price for a product ───────────────────────────

  /**
   * Returns the active flash deal price for a product (if any).
   * Called by OrdersService at checkout — server is source of truth.
   *
   * @returns dealPrice if an active, non-expired deal exists; null otherwise
   */
  async getActiveDealPriceForProduct(productId: string): Promise<{ dealId: string; dealPrice: number } | null> {
    const now = new Date()
    const deal = await this.prisma.flashDeal.findFirst({
      where: {
        productId,
        status: 'active',
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, dealPrice: true },
    })

    if (!deal) return null
    return { dealId: deal.id, dealPrice: deal.dealPrice.toNumber() }
  }

  // ─── Cron: expire stale deals every 5 minutes ────────────────────────────

  @Cron('*/5 * * * *')
  async expireStaleDeals(): Promise<void> {
    const now = new Date()
    const result = await this.prisma.flashDeal.updateMany({
      where: {
        status: 'active',
        expiresAt: { lte: now },
      },
      data: { status: 'expired' },
    })

    if (result.count > 0) {
      this.logger.log(`Expired ${result.count} flash deal(s)`)
    }
  }
}
