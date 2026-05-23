/**
 * Scheduled Orders Service — Story 11.2: Scheduled & Recurring Orders
 *
 * Manages creation, update, cancellation, and cron-based triggering of
 * scheduled orders. Recurring orders automatically create the next week's
 * ScheduledOrder after triggering.
 *
 * Architecture guardrails:
 * - Cron runs every 5 min; trigger window = scheduledFor - 30 min
 * - cartSnapshot stores items at scheduling time (not live inventory)
 * - If product is unavailable at trigger time the order still attempts;
 *   OrdersService.createOrder() will throw and the customer is notified via FCM.
 * - Minimum scheduling lead time: 1 hour ahead
 * - Maximum scheduling lead time: 7 days ahead
 * - Recurring: same time-of-day, next matching weekday (no external lib)
 */
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common'
import { Cron, CronExpression } from '@nestjs/schedule'
import { PrismaService } from '../../prisma/prisma.service'
import { FcmService } from '../fcm/fcm.service'
import { OrdersService } from '../orders/orders.service'
import type { CreateScheduledOrderDto } from './dto/create-scheduled-order.dto'
import type { UpdateScheduledOrderDto } from './dto/update-scheduled-order.dto'
import type {
  ScheduledOrderResponse,
  CancelScheduledOrderResponse,
} from '@hamama/shared-types'

const MIN_LEAD_HOURS = 1
const MAX_LEAD_DAYS = 7
/** Minutes before scheduledFor that the cron triggers the real order */
const TRIGGER_WINDOW_MINUTES = 30

@Injectable()
export class ScheduledOrdersService {
  private readonly logger = new Logger(ScheduledOrdersService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcmService: FcmService,
    private readonly ordersService: OrdersService,
  ) {}

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private toResponse(row: Record<string, unknown>): ScheduledOrderResponse {
    return {
      id: row['id'] as string,
      status: row['status'] as 'pending' | 'triggered' | 'cancelled',
      scheduledFor: (row['scheduledFor'] as Date).toISOString(),
      isRecurring: row['isRecurring'] as boolean,
      recurringDayOfWeek: (row['recurringDayOfWeek'] as number | null) ?? null,
      paymentMethod: row['paymentMethod'] as ScheduledOrderResponse['paymentMethod'],
      items: (row['cartSnapshot'] as ScheduledOrderResponse['items']),
      triggeredOrderId: (row['triggeredOrderId'] as string | null) ?? null,
      createdAt: (row['createdAt'] as Date).toISOString(),
      updatedAt: (row['updatedAt'] as Date).toISOString(),
    }
  }

  private validateScheduledFor(scheduledForIso: string): Date {
    const scheduledFor = new Date(scheduledForIso)
    const now = new Date()

    const minTime = new Date(now.getTime() + MIN_LEAD_HOURS * 60 * 60 * 1000)
    const maxTime = new Date(now.getTime() + MAX_LEAD_DAYS * 24 * 60 * 60 * 1000)

    if (scheduledFor < minTime) {
      throw new BadRequestException({
        message: 'Scheduled time must be at least 1 hour in the future',
        code: 'SCHEDULED_TIME_TOO_SOON',
      })
    }
    if (scheduledFor > maxTime) {
      throw new BadRequestException({
        message: 'Scheduled time must be within 7 days from now',
        code: 'SCHEDULED_TIME_TOO_FAR',
      })
    }
    return scheduledFor
  }

  /**
   * Calculate the next occurrence of the same time-of-day on the given day-of-week.
   * Does NOT use any calendar library — pure arithmetic.
   */
  private nextWeekOccurrence(from: Date, dayOfWeek: number): Date {
    const next = new Date(from.getTime() + 7 * 24 * 60 * 60 * 1000)
    // Adjust day-of-week to match (should already be correct since we add 7 days)
    const diff = ((dayOfWeek - next.getDay()) + 7) % 7
    next.setDate(next.getDate() + diff)
    return next
  }

  // ─── CRUD ─────────────────────────────────────────────────────────────────

  async create(
    dto: CreateScheduledOrderDto,
    userId: string,
  ): Promise<ScheduledOrderResponse> {
    const scheduledFor = this.validateScheduledFor(dto.scheduledFor)

    // Validate delivery address belongs to user
    const address = await this.prisma.customerAddress.findUnique({
      where: { id: dto.deliveryAddressId },
    })
    if (!address || address.customerId !== userId) {
      throw new BadRequestException({
        message: 'Delivery address not found or not owned by customer',
        code: 'INVALID_DELIVERY_ADDRESS',
      })
    }

    const recurringDayOfWeek = dto.isRecurring ? scheduledFor.getDay() : null

    // Store address snapshot for decoupled trigger
    const deliveryAddress = {
      id: address.id,
      neighborhoodId: address.neighborhoodId,
      label: address.label,
      fullAddress: address.fullAddress,
      lat: Number(address.lat),
      lng: Number(address.lng),
    }

    const record = await this.prisma.scheduledOrder.create({
      data: {
        userId,
        cartSnapshot: dto.items as unknown as object,
        deliveryAddress: deliveryAddress as unknown as object,
        paymentMethod: dto.paymentMethod,
        scheduledFor,
        isRecurring: dto.isRecurring,
        recurringDayOfWeek,
        status: 'pending',
      },
    })

    return this.toResponse(record as unknown as Record<string, unknown>)
  }

  async listForUser(userId: string): Promise<ScheduledOrderResponse[]> {
    const records = await this.prisma.scheduledOrder.findMany({
      where: {
        userId,
        status: { in: ['pending'] },
      },
      orderBy: { scheduledFor: 'asc' },
    })
    return records.map((r) => this.toResponse(r as unknown as Record<string, unknown>))
  }

  async updateTime(
    id: string,
    dto: UpdateScheduledOrderDto,
    userId: string,
  ): Promise<ScheduledOrderResponse> {
    const record = await this.prisma.scheduledOrder.findUnique({ where: { id } })

    if (!record || record.userId !== userId) {
      throw new NotFoundException({ message: 'Scheduled order not found', code: 'NOT_FOUND' })
    }
    if (record.status !== 'pending') {
      throw new BadRequestException({
        message: 'Only pending scheduled orders can be edited',
        code: 'NOT_EDITABLE',
      })
    }

    const newScheduledFor = this.validateScheduledFor(dto.scheduledFor)

    // If recurring, update dayOfWeek to match the new date
    const recurringDayOfWeek = record.isRecurring ? newScheduledFor.getDay() : null

    const updated = await this.prisma.scheduledOrder.update({
      where: { id },
      data: { scheduledFor: newScheduledFor, recurringDayOfWeek },
    })

    return this.toResponse(updated as unknown as Record<string, unknown>)
  }

  async cancel(
    id: string,
    userId: string,
  ): Promise<CancelScheduledOrderResponse> {
    const record = await this.prisma.scheduledOrder.findUnique({ where: { id } })

    if (!record || record.userId !== userId) {
      throw new NotFoundException({ message: 'Scheduled order not found', code: 'NOT_FOUND' })
    }
    if (record.status !== 'pending') {
      throw new BadRequestException({
        message: 'Only pending scheduled orders can be cancelled',
        code: 'NOT_CANCELLABLE',
      })
    }

    await this.prisma.scheduledOrder.update({
      where: { id },
      data: { status: 'cancelled' },
    })

    return { id, status: 'cancelled' }
  }

  // ─── Cron trigger ─────────────────────────────────────────────────────────

  /**
   * Runs every 5 minutes.
   * Finds pending ScheduledOrders where scheduledFor <= now + 30 min
   * and triggers a real Order for each.
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async triggerDueOrders(): Promise<void> {
    const windowEnd = new Date(Date.now() + TRIGGER_WINDOW_MINUTES * 60 * 1000)

    const dueOrders = await this.prisma.scheduledOrder.findMany({
      where: {
        status: 'pending',
        scheduledFor: { lte: windowEnd },
      },
      include: { user: { select: { id: true, fcmToken: true } } },
    })

    for (const scheduled of dueOrders) {
      await this.triggerSingleOrder(scheduled as unknown as ScheduledOrderRecord)
    }
  }

  private async triggerSingleOrder(scheduled: ScheduledOrderRecord): Promise<void> {
    // Atomic claim: only proceed if we can atomically transition pending → triggered.
    // Prevents double-triggering when multiple cron instances run concurrently.
    const claimed = await this.prisma.scheduledOrder.updateMany({
      where: { id: scheduled.id, status: 'pending' },
      data: { status: 'triggered' },
    })
    if (claimed.count === 0) {
      // Already claimed by another cron run — skip silently
      return
    }

    try {
      // Build CreateOrderDto from snapshot
      const snapshot = scheduled.cartSnapshot as SnapshotItem[]
      const addressSnap = scheduled.deliveryAddress as AddressSnapshot

      const createDto = {
        items: snapshot.map((item) => ({
          productId: item.productId,
          merchantId: item.merchantId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        })),
        deliveryAddressId: addressSnap.id,
        paymentMethod: scheduled.paymentMethod as 'cash_on_delivery' | 'vodafone_cash' | 'instapay',
        neighborhoodId: addressSnap.neighborhoodId,
      }

      const result = await this.ordersService.createOrder(
        createDto as Parameters<OrdersService['createOrder']>[0],
        scheduled.userId,
      )

      // Record the triggered order ID (status already set to 'triggered' atomically above)
      await this.prisma.scheduledOrder.update({
        where: { id: scheduled.id },
        data: { triggeredOrderId: result.orderId },
      })

      // Notify customer (skip if no FCM token)
      if (scheduled.user.fcmToken) {
        await this.fcmService.sendToToken(
          scheduled.user.fcmToken,
          'طلبك المجدول تم تفعيله 📦',
          `تم تفعيل طلبك المجدول وسيصلك قريباً.`,
          { type: 'scheduled_order_triggered', orderId: result.orderId },
        )
      }

      // Handle recurring — create next week's order
      if (scheduled.isRecurring && scheduled.recurringDayOfWeek !== null) {
        const nextScheduledFor = this.nextWeekOccurrence(
          scheduled.scheduledFor,
          scheduled.recurringDayOfWeek,
        )

        await this.prisma.scheduledOrder.create({
          data: {
            userId: scheduled.userId,
            cartSnapshot: scheduled.cartSnapshot as object,
            deliveryAddress: scheduled.deliveryAddress as object,
            paymentMethod: scheduled.paymentMethod,
            scheduledFor: nextScheduledFor,
            isRecurring: true,
            recurringDayOfWeek: scheduled.recurringDayOfWeek,
            status: 'pending',
          },
        })

        this.logger.log(
          `Recurring ScheduledOrder created for user ${scheduled.userId} at ${nextScheduledFor.toISOString()}`,
        )
      }

      this.logger.log(
        `ScheduledOrder ${scheduled.id} triggered → Order ${result.orderId}`,
      )
    } catch (err) {
      this.logger.error(
        `Failed to trigger ScheduledOrder ${scheduled.id}: ${String(err)}`,
      )
      // Status is already 'triggered' from the atomic claim — no further update needed.
      // Notify customer of failure (skip if no FCM token)
      if (scheduled.user.fcmToken) {
        await this.fcmService.sendToToken(
          scheduled.user.fcmToken,
          'تعذّر تفعيل طلبك المجدول',
          'بعض منتجات طلبك غير متوفرة. يرجى إعادة الجدولة.',
          { type: 'scheduled_order_failed', scheduledOrderId: scheduled.id },
        )
      }
    }
  }

  // Expose for testing — allows triggering a specific scheduled order by id
  async triggerById(id: string): Promise<void> {
    const record = await this.prisma.scheduledOrder.findUnique({
      where: { id },
      include: { user: { select: { id: true, fcmToken: true } } },
    })
    if (!record) throw new NotFoundException({ message: 'Not found', code: 'NOT_FOUND' })
    await this.triggerSingleOrder(record as unknown as ScheduledOrderRecord)
  }
}

// ─── Internal types ────────────────────────────────────────────────────────

interface SnapshotItem {
  productId: string
  merchantId: string
  quantity: number
  unitPrice: number
  productName?: string
}

interface AddressSnapshot {
  id: string
  neighborhoodId: string
  label?: string
  fullAddress?: string
  lat?: number
  lng?: number
}

interface ScheduledOrderRecord {
  id: string
  userId: string
  cartSnapshot: unknown
  deliveryAddress: unknown
  paymentMethod: string
  scheduledFor: Date
  isRecurring: boolean
  recurringDayOfWeek: number | null
  status: string
  triggeredOrderId: string | null
  createdAt: Date
  updatedAt: Date
  user: { id: string; fcmToken: string | null }
}
