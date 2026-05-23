/**
 * AdminOrdersService — Story 9.1: Real-Time Order Monitoring Dashboard
 *
 * Provides:
 *   getActiveOrders()  — active orders (pending | accepted | picked_up) for the monitoring table
 *   getOrderTimeline() — full status-change history for a single order
 *   manualIntervene()  — admin marks a step complete; writes immutable audit log
 */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type {
  AdminOrderMonitoringRow,
  AdminOrderTimeline,
  ManualOrderInterventionResponse,
} from '@hamama/shared-types'
import type { ManualInterventionDto } from './dto/manual-intervention.dto'
import type { OrderStatus as PrismaOrderStatus } from '@prisma/client'

/** Forward-only transitions allowed for manual intervention */
const ALLOWED_TRANSITIONS: Record<string, PrismaOrderStatus> = {
  pending: 'accepted',
  accepted: 'picked_up',
  picked_up: 'delivered',
} as const

const STUCK_PENDING_THRESHOLD_SECONDS = 600 // 10 minutes

@Injectable()
export class AdminOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── AC1, AC2, AC3 ──────────────────────────────────────────────────────────

  /**
   * Story 12.8: Accept optional cityId / neighborhoodId filter for scope isolation.
   * Enforced at SQL WHERE level — never post-fetch in JS.
   */
  async getActiveOrders(cityId?: string, neighborhoodId?: string): Promise<AdminOrderMonitoringRow[]> {
    // Resolve neighborhood IDs for city scope
    let neighborhoodFilter: { neighborhoodId?: string | { in: string[] } } = {}
    if (neighborhoodId) {
      neighborhoodFilter = { neighborhoodId }
    } else if (cityId) {
      const neighborhoods = await this.prisma.neighborhood.findMany({
        where: { cityId },
        select: { id: true },
      })
      if (neighborhoods.length > 0) {
        neighborhoodFilter = { neighborhoodId: { in: neighborhoods.map((n) => n.id) } }
      }
    }

    const orders = await this.prisma.order.findMany({
      where: {
        status: { in: ['pending', 'accepted', 'picked_up'] },
        ...neighborhoodFilter,
      },
      orderBy: { createdAt: 'asc' },
      include: {
        neighborhood: { select: { displayNameAr: true } },
        customer: { select: { phone: true } },
        driver: {
          select: {
            firstName: true,
            user: { select: { phone: true } },
          },
        },
        items: {
          distinct: ['merchantId'],
          select: { merchantId: true },
        },
      },
    })

    // Collect all unique merchant IDs to resolve names in one query
    const merchantIds = [
      ...new Set(orders.flatMap((o) => o.items.map((i) => i.merchantId))),
    ]

    const merchants =
      merchantIds.length > 0
        ? await this.prisma.merchant.findMany({
            where: { id: { in: merchantIds } },
            select: { id: true, name: true },
          })
        : []

    const merchantNameMap = new Map(merchants.map((m) => [m.id, m.name]))

    const now = Date.now()

    return orders.map((order) => {
      const createdMs = order.createdAt.getTime()
      const elapsedSeconds = Math.floor((now - createdMs) / 1000)
      const isStuckPending =
        order.status === 'pending' &&
        elapsedSeconds > STUCK_PENDING_THRESHOLD_SECONDS

      const uniqueMerchantIds = [
        ...new Set(order.items.map((i) => i.merchantId)),
      ]
      const merchantNames = uniqueMerchantIds
        .map((id) => merchantNameMap.get(id) ?? id)
        .join('، ')

      const driverDisplay = order.driver
        ? `${order.driver.firstName ?? ''} ${order.driver.user.phone}`.trim()
        : null

      return {
        orderId: order.id,
        status: order.status as AdminOrderMonitoringRow['status'],
        neighborhoodName: order.neighborhood.displayNameAr,
        merchantNames,
        driverDisplay,
        customerPhone: maskPhone(order.customer.phone),
        createdAt: order.createdAt.toISOString(),
        elapsedSeconds,
        isStuckPending,
      }
    })
  }

  // ─── AC4 ─────────────────────────────────────────────────────────────────────

  async getOrderTimeline(orderId: string): Promise<AdminOrderTimeline> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        createdAt: true,
        statusHistory: {
          orderBy: { changedAt: 'asc' },
          select: {
            fromStatus: true,
            toStatus: true,
            changedAt: true,
          },
        },
      },
    })

    if (!order) {
      throw new NotFoundException({ message: 'الطلب غير موجود', code: 'ORDER_NOT_FOUND' })
    }

    const events = order.statusHistory.map((h) => ({
      fromStatus: h.fromStatus as AdminOrderTimeline['events'][number]['fromStatus'],
      toStatus: h.toStatus as string,
      changedAt: h.changedAt.toISOString(),
    }))

    const findAt = (toStatus: string): string | null =>
      order.statusHistory.find((h) => h.toStatus === toStatus)?.changedAt.toISOString() ?? null

    return {
      orderId: order.id,
      currentStatus: order.status as string,
      events,
      createdAt: order.createdAt.toISOString(),
      acceptedAt: findAt('accepted'),
      pickedUpAt: findAt('picked_up'),
      deliveredAt: findAt('delivered'),
      cancelledAt: findAt('cancelled'),
    }
  }

  // ─── AC5 ─────────────────────────────────────────────────────────────────────

  async manualIntervene(
    orderId: string,
    adminUserId: string,
    dto: ManualInterventionDto,
  ): Promise<ManualOrderInterventionResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true },
    })

    if (!order) {
      throw new NotFoundException({ message: 'الطلب غير موجود', code: 'ORDER_NOT_FOUND' })
    }

    const expectedNext = ALLOWED_TRANSITIONS[order.status]
    if (!expectedNext || expectedNext !== dto.newStatus) {
      throw new BadRequestException({
        message: `لا يمكن الانتقال من ${order.status} إلى ${dto.newStatus}`,
        code: 'INVALID_TRANSITION',
      })
    }

    const previousStatus = order.status as PrismaOrderStatus

    // Execute update + audit log in a single transaction
    const [, auditEntry] = await this.prisma.$transaction([
      this.prisma.order.update({
        where: { id: orderId },
        data: { status: dto.newStatus as PrismaOrderStatus },
      }),
      this.prisma.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: previousStatus,
          toStatus: dto.newStatus as PrismaOrderStatus,
          changedBy: adminUserId,
        },
      }),
      this.prisma.auditLog.create({
        data: {
          action: 'order_manual_intervention',
          entityType: 'order',
          entityId: orderId,
          performedBy: adminUserId,
          notes: `[${previousStatus} → ${dto.newStatus}] ${dto.note}`,
        },
      }),
    ])

    return {
      orderId,
      previousStatus: previousStatus as string,
      newStatus: dto.newStatus,
      interventionId: auditEntry.id,
    }
  }

  // ─── Story 15-1: Payment-failed orders ───────────────────────────────────────

  /**
   * Return orders stuck in payment_failed state — for admin review and manual retry.
   * Ordered by createdAt desc (most recent failures first).
   * Supports optional cityId / neighborhoodId scope filter.
   */
  async getPaymentFailedOrders(
    cityId?: string,
    neighborhoodId?: string,
  ): Promise<AdminOrderMonitoringRow[]> {
    let neighborhoodFilter: { neighborhoodId?: string | { in: string[] } } = {}
    if (neighborhoodId) {
      neighborhoodFilter = { neighborhoodId }
    } else if (cityId) {
      const neighborhoods = await this.prisma.neighborhood.findMany({
        where: { cityId },
        select: { id: true },
      })
      if (neighborhoods.length > 0) {
        neighborhoodFilter = { neighborhoodId: { in: neighborhoods.map((n) => n.id) } }
      }
    }

    const orders = await this.prisma.order.findMany({
      where: { status: 'payment_failed', ...neighborhoodFilter },
      orderBy: { createdAt: 'desc' },
      include: {
        neighborhood: { select: { displayNameAr: true } },
        customer: { select: { phone: true } },
        driver: { select: { firstName: true, user: { select: { phone: true } } } },
        items: { distinct: ['merchantId'], select: { merchantId: true } },
      },
    })

    const merchantIds = [...new Set(orders.flatMap((o) => o.items.map((i) => i.merchantId)))]
    const merchants =
      merchantIds.length > 0
        ? await this.prisma.merchant.findMany({
            where: { id: { in: merchantIds } },
            select: { id: true, name: true },
          })
        : []
    const merchantNameMap = new Map(merchants.map((m) => [m.id, m.name]))
    const now = Date.now()

    return orders.map((order) => {
      const elapsedSeconds = Math.floor((now - order.createdAt.getTime()) / 1000)
      const uniqueMerchantIds = [...new Set(order.items.map((i) => i.merchantId))]
      const merchantNames = uniqueMerchantIds.map((id) => merchantNameMap.get(id) ?? id).join('، ')
      const driverDisplay = order.driver
        ? `${order.driver.firstName ?? ''} ${order.driver.user.phone}`.trim()
        : null
      return {
        orderId: order.id,
        status: order.status as AdminOrderMonitoringRow['status'],
        neighborhoodName: order.neighborhood.displayNameAr,
        merchantNames,
        driverDisplay,
        customerPhone: maskPhone(order.customer.phone),
        createdAt: order.createdAt.toISOString(),
        elapsedSeconds,
        isStuckPending: false,
      }
    })
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Show only last 4 digits of phone: +2010****5678 */
function maskPhone(phone: string): string {
  if (phone.length <= 4) return phone
  return `${phone.slice(0, -4).replace(/\d/g, '*')}${phone.slice(-4)}`
}
