/**
 * MerchantOrdersService — Story 5.2: Two-Button Merchant Interface
 *                          Story 8.4: 7-Day Trial Expiry Alert & Subscription Gate
 *                          Story 12.6: Hamama Pay capture on merchant acceptance
 *
 * Provides order management for merchants:
 *  - getNewOrders: pending orders with items from this merchant (gated by subscription)
 *  - getReadyOrders: accepted orders with items from this merchant (gated by subscription)
 *  - acceptOrder: pending → accepted (captures wallet reservation if hamama_pay)
 *  - markOrderReady: accepted → ready
 */
import { Injectable, ForbiddenException, BadRequestException, NotFoundException, Optional, Logger } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { MerchantSubscriptionService } from '../merchant-subscription/merchant-subscription.service'
import { WalletService } from '../wallet/wallet.service'
import type { MerchantOrder, MerchantOrdersResponse, OrderActionResponse } from '@hamama/shared-types'

export interface MerchantStatusResponse {
  data: {
    isActive: boolean
    consentGiven: boolean
  }
}

@Injectable()
export class MerchantOrdersService {
  private readonly logger = new Logger(MerchantOrdersService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptionService: MerchantSubscriptionService,
    @Optional() private readonly walletService?: WalletService,
  ) {}

  /**
   * Resolve the internal Merchant.id from the Firebase UID (User.id).
   * Throws NotFoundException if the merchant record is not found.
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
   * Map a Prisma Order row + filtered items to MerchantOrder DTO.
   */
  private toDto(
    order: {
      id: string
      status: string
      totalAmount: { toNumber(): number }
      createdAt: Date
      customer: { phone: string }
      items: Array<{ productName: string; quantity: number; unitPrice: { toNumber(): number } }>
    },
  ): MerchantOrder {
    return {
      orderId: order.id,
      customerPhone: order.customer.phone,
      items: order.items.map((item) => ({
        name: item.productName,
        quantity: item.quantity,
        price: item.unitPrice.toNumber(),
      })),
      createdAt: order.createdAt.toISOString(),
      totalAmount: order.totalAmount.toNumber(),
      status: order.status as MerchantOrder['status'],
    }
  }

  /**
   * GET /merchant/me/status
   * Returns activation and consent status for a merchant user.
   * Used by the merchant app to decide which screen to show after login.
   * Does NOT require isActive=true — pending merchants also need this.
   */
  async getMerchantStatus(userUid: string): Promise<MerchantStatusResponse> {
    const result = await this.prisma.user.findUnique({
      where: { id: userUid },
      select: {
        consentGivenAt: true,
        merchant: {
          select: { isActive: true },
        },
      },
    })

    if (!result?.merchant) {
      throw new NotFoundException({ message: 'Merchant not found', code: 'MERCHANT_NOT_FOUND' })
    }

    return {
      data: {
        isActive: result.merchant.isActive,
        consentGiven: result.consentGivenAt !== null,
      },
    }
  }

  /**
   * AC7 — GET /merchant/orders/new
   * Returns orders in 'pending' status that contain items from this merchant.
   * Story 8.4 AC3/AC6: gated — expired-trial merchants receive SUBSCRIPTION_REQUIRED.
   */
  async getNewOrders(userUid: string): Promise<MerchantOrdersResponse> {
    await this.subscriptionService.checkSubscriptionAccess(userUid)
    const merchantId = await this.resolveMerchantId(userUid)

    const orders = await this.prisma.order.findMany({
      where: {
        status: 'pending',
        items: { some: { merchantId } },
      },
      include: {
        customer: { select: { phone: true } },
        items: {
          where: { merchantId },
          select: { productName: true, quantity: true, unitPrice: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    })

    return { data: orders.map((o) => this.toDto(o)) }
  }

  /**
   * AC8 — GET /merchant/orders/ready
   * Returns orders in 'accepted' status that contain items from this merchant.
   * Story 8.4 AC3/AC6: gated — expired-trial merchants receive SUBSCRIPTION_REQUIRED.
   */
  async getReadyOrders(userUid: string): Promise<MerchantOrdersResponse> {
    await this.subscriptionService.checkSubscriptionAccess(userUid)
    const merchantId = await this.resolveMerchantId(userUid)

    const orders = await this.prisma.order.findMany({
      where: {
        status: 'accepted',
        items: { some: { merchantId } },
      },
      include: {
        customer: { select: { phone: true } },
        items: {
          where: { merchantId },
          select: { productName: true, quantity: true, unitPrice: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    })

    return { data: orders.map((o) => this.toDto(o)) }
  }

  /**
   * AC5 — POST /orders/:id/accept
   * Transitions order: pending → accepted.
   * Guards: order must belong to merchant and be in 'pending' status.
   */
  async acceptOrder(userUid: string, orderId: string): Promise<OrderActionResponse> {
    const merchantId = await this.resolveMerchantId(userUid)

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: { where: { merchantId }, select: { id: true } } },
    })

    if (!order) {
      throw new NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' })
    }

    // Ownership: merchant must have at least one item in this order
    if (order.items.length === 0) {
      throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' })
    }

    if (order.status !== 'pending') {
      throw new BadRequestException({
        message: 'Cannot accept order in current status',
        code: 'INVALID_STATUS_TRANSITION',
      })
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: { status: 'accepted' },
      select: { id: true, status: true, paymentMethod: true, walletReservationRef: true },
    })

    // Story 12.6: Capture wallet reservation when merchant accepts the order
    if (updated.paymentMethod === 'hamama_pay' && updated.walletReservationRef && this.walletService) {
      this.walletService.capture(updated.walletReservationRef, orderId).catch((err) =>
        this.logger.error('Wallet capture failed after merchant acceptance', err),
      )
    }

    return { data: { orderId: updated.id, status: updated.status } }
  }

  /**
   * AC6 — POST /orders/:id/mark-ready
   * Transitions order: accepted → ready.
   * Guards: order must belong to merchant and be in 'accepted' status.
   */
  async markOrderReady(userUid: string, orderId: string): Promise<OrderActionResponse> {
    const merchantId = await this.resolveMerchantId(userUid)

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: { where: { merchantId }, select: { id: true } } },
    })

    if (!order) {
      throw new NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' })
    }

    // Ownership: merchant must have at least one item in this order
    if (order.items.length === 0) {
      throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' })
    }

    if (order.status !== 'accepted') {
      throw new BadRequestException({
        message: 'Cannot mark order ready in current status',
        code: 'INVALID_STATUS_TRANSITION',
      })
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: { status: 'ready' },
      select: { id: true, status: true },
    })

    return { data: { orderId: updated.id, status: updated.status } }
  }
}
