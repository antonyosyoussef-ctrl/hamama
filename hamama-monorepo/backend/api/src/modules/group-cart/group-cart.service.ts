/**
 * GroupCartService — Story 11.3: Group Order — Shared Cart with Friends
 *
 * Business rules:
 * - Max 4 participants per cart (AC3)
 * - Only the creator can checkout (AC5)
 * - Group cart expires after 30 minutes of no checkout (AC7)
 * - Socket.IO emits group-cart:updated to room group:{token} on every mutation (AC4)
 * - Checkout delegates to OrdersService.createOrder() (AC6)
 */
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
  Optional,
} from '@nestjs/common'
import { Cron, CronExpression } from '@nestjs/schedule'
import { PrismaService } from '../../prisma/prisma.service'
import { FcmService } from '../fcm/fcm.service'
import { OrdersService } from '../orders/orders.service'
import { OrdersGateway } from '../orders/orders.gateway'
import type {
  GroupCartResponse,
  GroupCartParticipant,
  GroupCartItem,
  CreateGroupCartResponse,
  JoinGroupCartResponse,
  GroupCartItemMutationResponse,
  GroupCartCheckoutResponse,
} from '@hamama/shared-types'
import type { AddGroupCartItemDto } from './dto/add-group-cart-item.dto'
import type { GroupCartCheckoutDto } from './dto/group-cart-checkout.dto'

const MAX_PARTICIPANTS = 4
const EXPIRY_MINUTES = 30
const DEEP_LINK_SCHEME = 'hamama-customer://group'

@Injectable()
export class GroupCartService {
  private readonly logger = new Logger(GroupCartService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcmService: FcmService,
    private readonly ordersService: OrdersService,
    @Optional() private readonly ordersGateway?: OrdersGateway,
  ) {}

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private expiresAt(): Date {
    return new Date(Date.now() + EXPIRY_MINUTES * 60 * 1000)
  }

  private maskPhone(phone: string): string {
    if (phone.length < 7) return '***'
    return `${phone.slice(0, 3)}****${phone.slice(-4)}`
  }

  private async fetchCart(token: string) {
    const cart = await this.prisma.groupCart.findUnique({
      where: { token },
      include: {
        creator: true,
        participants: { include: { user: true }, orderBy: { joinedAt: 'asc' } },
        items: {
          include: {
            product: { include: { merchant: true } },
            addedBy: true,
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    })
    return cart
  }

  private toResponse(cart: NonNullable<Awaited<ReturnType<typeof this.fetchCart>>>): GroupCartResponse {
    const DELIVERY_FEE = 15

    const items: GroupCartItem[] = cart.items.map((i) => ({
      id: i.id,
      addedById: i.addedById,
      productId: i.productId,
      productName: i.product.name,
      merchantId: i.product.merchantId,
      merchantName: i.product.merchant.name,
      unitPrice: Number(i.product.price),
      quantity: i.quantity,
    }))

    const itemTotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0)

    const participants: GroupCartParticipant[] = cart.participants.map((p) => ({
      userId: p.userId,
      phone: this.maskPhone(p.user.phone),
      joinedAt: p.joinedAt.toISOString(),
      isCreator: p.userId === cart.creatorId,
    }))

    return {
      token: cart.token,
      status: cart.status as GroupCartResponse['status'],
      creatorId: cart.creatorId,
      participants,
      items,
      itemTotal: Math.round(itemTotal * 100) / 100,
      deliveryFee: DELIVERY_FEE,
      grandTotal: Math.round((itemTotal + DELIVERY_FEE) * 100) / 100,
      expiresAt: cart.expiresAt.toISOString(),
      orderId: cart.orderId ?? null,
    }
  }

  /** Emit real-time update to the Socket.IO room for this group cart */
  private emitUpdate(token: string, cart: GroupCartResponse): void {
    // OrdersGateway is injected @Optional — emit when available (stub when not installed)
    if (this.ordersGateway) {
      this.ordersGateway.emitGroupCartUpdated(token, cart)
    }
  }

  // ─── POST /group-cart — Create session (AC1) ──────────────────────────────

  async createCart(creatorId: string): Promise<CreateGroupCartResponse> {
    const expires = this.expiresAt()

    const cart = await this.prisma.$transaction(async (tx) => {
      const newCart = await tx.groupCart.create({
        data: {
          creatorId,
          expiresAt: expires,
        },
      })
      // Creator is the first participant
      await tx.groupCartParticipant.create({
        data: {
          groupCartId: newCart.id,
          userId: creatorId,
        },
      })
      return newCart
    })

    return {
      token: cart.token,
      deepLink: `${DEEP_LINK_SCHEME}/${cart.token}`,
      expiresAt: cart.expiresAt.toISOString(),
    }
  }

  // ─── GET /group-cart/:token — Get current state (AC2) ─────────────────────

  async getCart(token: string): Promise<GroupCartResponse> {
    const cart = await this.fetchCart(token)
    if (!cart) throw new NotFoundException({ message: 'Group cart not found', code: 'GROUP_CART_NOT_FOUND' })
    return this.toResponse(cart)
  }

  // ─── POST /group-cart/:token/join — Join as participant (AC2, AC3) ─────────

  async joinCart(token: string, userId: string): Promise<JoinGroupCartResponse> {
    const cart = await this.fetchCart(token)
    if (!cart) throw new NotFoundException({ message: 'Group cart not found', code: 'GROUP_CART_NOT_FOUND' })

    if (cart.status !== 'open') {
      throw new BadRequestException({ message: 'Group cart is no longer open', code: 'GROUP_CART_NOT_OPEN' })
    }
    if (new Date() > cart.expiresAt) {
      throw new BadRequestException({ message: 'الأوردر الجماعي انتهت مدته', code: 'GROUP_CART_EXPIRED' })
    }

    const alreadyJoined = cart.participants.some((p) => p.userId === userId)
    if (alreadyJoined) {
      return { joined: false, token }
    }

    if (cart.participants.length >= MAX_PARTICIPANTS) {
      throw new BadRequestException({
        message: 'الأوردر الجماعي وصل للحد الأقصى (4 أشخاص)',
        code: 'GROUP_CART_FULL',
      })
    }

    await this.prisma.groupCartParticipant.create({
      data: { groupCartId: cart.id, userId },
    })

    const updated = await this.fetchCart(token)
    if (updated) this.emitUpdate(token, this.toResponse(updated))

    return { joined: true, token }
  }

  // ─── POST /group-cart/:token/items — Add item (AC4) ───────────────────────

  async addItem(
    token: string,
    userId: string,
    dto: AddGroupCartItemDto,
  ): Promise<GroupCartItemMutationResponse> {
    const cart = await this.fetchCart(token)
    if (!cart) throw new NotFoundException({ message: 'Group cart not found', code: 'GROUP_CART_NOT_FOUND' })

    if (cart.status !== 'open') {
      throw new BadRequestException({ message: 'Group cart is no longer open', code: 'GROUP_CART_NOT_OPEN' })
    }
    if (new Date() > cart.expiresAt) {
      throw new BadRequestException({ message: 'الأوردر الجماعي انتهت مدته', code: 'GROUP_CART_EXPIRED' })
    }

    const isParticipant = cart.participants.some((p) => p.userId === userId)
    if (!isParticipant) {
      throw new ForbiddenException({ message: 'Must join the group cart first', code: 'NOT_A_PARTICIPANT' })
    }

    // Validate product exists
    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } })
    if (!product || !product.isAvailable) {
      throw new BadRequestException({ message: 'Product not available', code: 'PRODUCT_NOT_AVAILABLE' })
    }

    await this.prisma.groupCartItem.create({
      data: {
        groupCartId: cart.id,
        addedById: userId,
        productId: dto.productId,
        quantity: dto.quantity,
      },
    })

    // Refresh expiry on activity
    await this.prisma.groupCart.update({
      where: { id: cart.id },
      data: { expiresAt: this.expiresAt() },
    })

    const updated = await this.fetchCart(token)
    if (!updated) throw new NotFoundException({ message: 'Group cart not found', code: 'GROUP_CART_NOT_FOUND' })

    const response = this.toResponse(updated)
    this.emitUpdate(token, response)
    return { groupCart: response }
  }

  // ─── DELETE /group-cart/:token/items/:itemId — Remove own item (AC4) ──────

  async removeItem(
    token: string,
    userId: string,
    itemId: string,
  ): Promise<GroupCartItemMutationResponse> {
    const cart = await this.fetchCart(token)
    if (!cart) throw new NotFoundException({ message: 'Group cart not found', code: 'GROUP_CART_NOT_FOUND' })

    if (cart.status !== 'open') {
      throw new BadRequestException({ message: 'Group cart is no longer open', code: 'GROUP_CART_NOT_OPEN' })
    }

    const item = cart.items.find((i) => i.id === itemId)
    if (!item) throw new NotFoundException({ message: 'Item not found', code: 'ITEM_NOT_FOUND' })

    if (item.addedById !== userId) {
      throw new ForbiddenException({ message: 'Can only remove your own items', code: 'NOT_ITEM_OWNER' })
    }

    await this.prisma.groupCartItem.delete({ where: { id: itemId } })

    // Refresh expiry on activity
    await this.prisma.groupCart.update({
      where: { id: cart.id },
      data: { expiresAt: this.expiresAt() },
    })

    const updated = await this.fetchCart(token)
    if (!updated) throw new NotFoundException({ message: 'Group cart not found', code: 'GROUP_CART_NOT_FOUND' })

    const response = this.toResponse(updated)
    this.emitUpdate(token, response)
    return { groupCart: response }
  }

  // ─── POST /group-cart/:token/checkout — Creator checks out (AC5, AC6) ─────

  async checkout(
    token: string,
    creatorId: string,
    dto: GroupCartCheckoutDto,
  ): Promise<GroupCartCheckoutResponse> {
    const cart = await this.fetchCart(token)
    if (!cart) throw new NotFoundException({ message: 'Group cart not found', code: 'GROUP_CART_NOT_FOUND' })

    if (cart.status !== 'open') {
      throw new BadRequestException({ message: 'Group cart is no longer open', code: 'GROUP_CART_NOT_OPEN' })
    }
    if (cart.creatorId !== creatorId) {
      throw new ForbiddenException({ message: 'Only the creator can checkout', code: 'NOT_CREATOR' })
    }
    if (new Date() > cart.expiresAt) {
      throw new BadRequestException({ message: 'الأوردر الجماعي انتهت مدته', code: 'GROUP_CART_EXPIRED' })
    }
    if (cart.items.length === 0) {
      throw new BadRequestException({ message: 'Cart is empty', code: 'CART_EMPTY' })
    }

    // Resolve creator's neighborhood
    const creator = await this.prisma.user.findUnique({ where: { id: creatorId } })
    if (!creator) throw new NotFoundException({ message: 'User not found', code: 'USER_NOT_FOUND' })

    // Build combined items list for OrdersService
    const orderItems = cart.items.map((i) => ({
      productId: i.productId,
      merchantId: i.product.merchantId,
      quantity: i.quantity,
      unitPrice: Number(i.product.price),
    }))

    const order = await this.ordersService.createOrder(
      {
        items: orderItems,
        deliveryAddressId: dto.deliveryAddressId,
        paymentMethod: dto.paymentMethod,
        neighborhoodId: creator.neighborhoodId,
      },
      creatorId,
    )

    // Mark group cart as checked out
    await this.prisma.groupCart.update({
      where: { id: cart.id },
      data: { status: 'checked_out', orderId: order.orderId },
    })

    // Notify all participants via FCM (AC6)
    const participantIds = cart.participants
      .filter((p) => p.userId !== creatorId)
      .map((p) => p.userId)

    if (participantIds.length > 0) {
      const tokens = await this.prisma.user.findMany({
        where: { id: { in: participantIds }, fcmToken: { not: null } },
        select: { fcmToken: true },
      })
      const fcmTokens = tokens.map((u) => u.fcmToken).filter((t): t is string => t !== null)
      for (const fcmToken of fcmTokens) {
        try {
          await this.fcmService.sendToToken(fcmToken, {
            title: 'طلبكم الجماعي اتبعت! 🎉',
            body: 'الكابتن في الطريق إليكم',
            data: { type: 'group_order_placed', orderId: order.orderId },
          })
        } catch (err) {
          this.logger.warn(`FCM notification failed for token: ${fcmToken}`, err)
        }
      }
    }

    return {
      orderId: order.orderId,
      totalAmount: order.totalAmount,
      deliveryFee: order.deliveryFee,
      paymentMethod: dto.paymentMethod,
    }
  }

  // ─── Cron: Expire stale group carts (AC7) ─────────────────────────────────

  @Cron(CronExpression.EVERY_MINUTE)
  async expireStaleGroupCarts(): Promise<void> {
    const now = new Date()
    const result = await this.prisma.groupCart.updateMany({
      where: { status: 'open', expiresAt: { lt: now } },
      data: { status: 'expired' },
    })
    if (result.count > 0) {
      this.logger.log(`Expired ${result.count} stale group cart(s)`)
    }
  }
}
