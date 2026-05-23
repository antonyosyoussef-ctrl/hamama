/**
 * MerchantEarningsService — Story 8.1: Merchant Earnings Dashboard
 *
 * Business logic for merchant earnings:
 *  - getEarnings: paginated completed orders + period aggregates
 *  - Platform fee = 10% of gross order total (server-calculated)
 *  - Scoped strictly to the authenticated merchant's own orders
 */
import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type {
  MerchantEarningsPeriod,
  MerchantEarningsSummary,
  MerchantCompletedOrder,
  MerchantEarningsResponse,
  MerchantOrderDetail,
  MerchantOrderDetailItem,
} from '@hamama/shared-types'

/** Hamama platform commission rate applied to merchant gross sales */
const PLATFORM_FEE_RATE = 0.10

@Injectable()
export class MerchantEarningsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolve the internal Merchant.id from the Firebase UID.
   */
  private async resolveMerchantId(userUid: string): Promise<string> {
    const merchant = await this.prisma.merchant.findFirst({
      where: { user: { id: userUid } },
      select: { id: true },
    })
    if (!merchant) {
      throw new NotFoundException({ message: 'Merchant not found', code: 'MERCHANT_NOT_FOUND' })
    }
    return merchant.id
  }

  /**
   * Compute the period start boundary for a given period key.
   */
  private periodStart(period: MerchantEarningsPeriod): Date {
    const now = new Date()
    if (period === 'today') {
      return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
    }
    if (period === 'week') {
      const dayOfWeek = now.getDay() === 0 ? 6 : now.getDay() - 1 // 0 = Monday
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayOfWeek, 0, 0, 0, 0)
    }
    // month
    return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
  }

  /**
   * Returns aggregated earnings summary + paginated completed order list.
   *
   * Only orders containing at least one item from this merchant (status=delivered)
   * within the selected period are included.
   * Financial totals are calculated server-side; no client-side arithmetic required.
   *
   * AC1–4: Summary metrics, period tabs, order list, order detail.
   */
  async getEarnings(
    userUid: string,
    period: MerchantEarningsPeriod,
    page: number = 1,
    pageSize: number = 20,
  ): Promise<MerchantEarningsResponse> {
    const merchantId = await this.resolveMerchantId(userUid)
    const start = this.periodStart(period)

    const safePage = Math.max(1, page)
    const safePageSize = Math.min(50, Math.max(1, pageSize))

    // All delivered orders containing this merchant's items within the period
    const baseWhere = {
      status: 'delivered' as const,
      updatedAt: { gte: start },
      items: { some: { merchantId } },
    }

    // Total count for pagination
    const totalOrders = await this.prisma.order.count({ where: baseWhere })

    // Paginated order rows
    const orders = await this.prisma.order.findMany({
      where: baseWhere,
      orderBy: { updatedAt: 'desc' },
      skip: (safePage - 1) * safePageSize,
      take: safePageSize,
      include: {
        customer: { select: { phone: true } },
        items: {
          where: { merchantId },
          select: { productName: true, quantity: true, unitPrice: true },
        },
      },
    })

    // Aggregate gross for the full period (not just current page)
    const allDelivered = await this.prisma.order.findMany({
      where: baseWhere,
      include: {
        items: {
          where: { merchantId },
          select: { quantity: true, unitPrice: true },
        },
      },
    })

    // Gross = sum of merchant-specific item line totals (not the full order total)
    const grossSalesEGP = allDelivered.reduce((sum, o) => {
      const orderMerchantGross = o.items.reduce(
        (s, item) => s + item.quantity * Number(item.unitPrice),
        0,
      )
      return sum + orderMerchantGross
    }, 0)

    const platformFeeEGP = Math.round(grossSalesEGP * PLATFORM_FEE_RATE * 100) / 100
    const netEarningsEGP = Math.round((grossSalesEGP - platformFeeEGP) * 100) / 100

    const summary: MerchantEarningsSummary = {
      completedOrders: allDelivered.length,
      grossSalesEGP,
      platformFeeEGP,
      netEarningsEGP,
      currency: 'EGP',
    }

    const orderRows: MerchantCompletedOrder[] = orders.map((o) => {
      // Derive customer first name from phone — full name not stored on User
      const customerFirstName = o.customer.phone.slice(0, 3) + '***'
      const itemCount = o.items.reduce((sum, item) => sum + item.quantity, 0)
      const orderTotalEGP = o.items.reduce(
        (sum, item) => sum + item.quantity * Number(item.unitPrice),
        0,
      )
      return {
        orderId: o.id,
        customerFirstName,
        itemCount,
        orderTotalEGP,
        deliveredAt: o.updatedAt.toISOString(),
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

  /**
   * Returns the detail view for a single completed order.
   * Validates that the order belongs to this merchant (at least one item from merchantId).
   *
   * AC5: Item breakdown, delivery fee split, net earning.
   */
  async getOrderDetail(userUid: string, orderId: string): Promise<MerchantOrderDetail> {
    const merchantId = await this.resolveMerchantId(userUid)

    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        status: 'delivered',
        items: { some: { merchantId } },
      },
      include: {
        items: {
          where: { merchantId },
          select: { productName: true, quantity: true, unitPrice: true },
        },
      },
    })

    if (!order) {
      throw new NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' })
    }

    const detailItems: MerchantOrderDetailItem[] = order.items.map((item) => ({
      productName: item.productName,
      quantity: item.quantity,
      unitPriceEGP: Number(item.unitPrice),
      lineTotalEGP: item.quantity * Number(item.unitPrice),
    }))

    const grossOrderEGP = detailItems.reduce((sum, i) => sum + i.lineTotalEGP, 0)
    const platformFeeEGP = Math.round(grossOrderEGP * PLATFORM_FEE_RATE * 100) / 100
    const netEarningEGP = Math.round((grossOrderEGP - platformFeeEGP) * 100) / 100

    return {
      orderId: order.id,
      items: detailItems,
      grossOrderEGP,
      deliveryFeeEGP: Number(order.deliveryFee),
      platformFeeEGP,
      netEarningEGP,
      deliveredAt: order.updatedAt.toISOString(),
    }
  }
}
