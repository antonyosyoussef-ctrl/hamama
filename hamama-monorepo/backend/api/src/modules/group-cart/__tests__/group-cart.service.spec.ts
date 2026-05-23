/**
 * GroupCartService Unit Tests — Story 11.3: Group Order — Shared Cart with Friends
 *
 * Covers: createCart, getCart, joinCart (max-participants enforcement),
 *         addItem, removeItem, checkout (delegation to OrdersService),
 *         expireStaleGroupCarts cron.
 */
// Mock @nestjs/schedule before any imports so the missing `cron` dep doesn't break module load
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => {},
  CronExpression: { EVERY_MINUTE: '* * * * *' },
}))

import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common'
import { GroupCartService } from '../group-cart.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'
import { OrdersService } from '../../orders/orders.service'

// ─── Mock builders ────────────────────────────────────────────────────────────

const TOKEN = '00000000-0000-0000-0000-000000000001'
const CART_ID = '00000000-0000-0000-0000-000000000002'
const CREATOR_ID = 'user-creator'
const USER_B = 'user-b'
const USER_C = 'user-c'
const USER_D = 'user-d'
const PRODUCT_ID = '00000000-0000-0000-0000-000000000010'
const ITEM_ID = '00000000-0000-0000-0000-000000000020'

function makeProduct(overrides = {}) {
  return {
    id: PRODUCT_ID,
    name: 'Tea',
    category: 'drinks',
    price: 10.0,
    isAvailable: true,
    merchantId: 'merchant-1',
    neighborhoodId: 'hood-1',
    createdAt: new Date(),
    updatedAt: new Date(),
    merchant: { id: 'merchant-1', name: 'المقهى' },
    ...overrides,
  }
}

function makeParticipant(userId: string, joinedAt = new Date()) {
  return {
    id: `part-${userId}`,
    groupCartId: CART_ID,
    userId,
    joinedAt,
    user: { id: userId, phone: `010${userId.slice(0, 8)}` },
  }
}

function makeItem(addedById = CREATOR_ID) {
  return {
    id: ITEM_ID,
    groupCartId: CART_ID,
    addedById,
    productId: PRODUCT_ID,
    quantity: 2,
    createdAt: new Date(),
    product: makeProduct(),
    addedBy: { id: addedById, phone: '01012345678' },
  }
}

function makeCart(overrides: Record<string, unknown> = {}) {
  return {
    id: CART_ID,
    token: TOKEN,
    creatorId: CREATOR_ID,
    status: 'open',
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    orderId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    creator: { id: CREATOR_ID, phone: '01012345678' },
    participants: [makeParticipant(CREATOR_ID)],
    items: [],
    ...overrides,
  }
}

// ─── Test suite ───────────────────────────────────────────────────────────────

describe('GroupCartService', () => {
  let service: GroupCartService
  let prisma: jest.Mocked<PrismaService>
  let fcm: jest.Mocked<FcmService>
  let ordersService: jest.Mocked<OrdersService>

  beforeEach(async () => {
    const prismaFactory = {
      provide: PrismaService,
      useValue: {
        groupCart: {
          create: jest.fn(),
          findUnique: jest.fn(),
          update: jest.fn(),
          updateMany: jest.fn(),
        },
        groupCartParticipant: {
          create: jest.fn(),
        },
        groupCartItem: {
          create: jest.fn(),
          delete: jest.fn(),
        },
        product: {
          findUnique: jest.fn(),
        },
        user: {
          findUnique: jest.fn(),
          findMany: jest.fn(),
        },
        $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
          return fn({
            groupCart: { create: jest.fn().mockResolvedValue({ id: CART_ID, token: TOKEN, expiresAt: new Date(Date.now() + 30 * 60 * 1000) }) },
            groupCartParticipant: { create: jest.fn() },
          })
        }),
      },
    }

    const fcmFactory = {
      provide: FcmService,
      useValue: {
        sendToToken: jest.fn(),
        sendToUser: jest.fn(),
      },
    }

    const ordersFactory = {
      provide: OrdersService,
      useValue: {
        createOrder: jest.fn(),
      },
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GroupCartService,
        prismaFactory,
        fcmFactory,
        ordersFactory,
      ],
    }).compile()

    service = module.get<GroupCartService>(GroupCartService)
    prisma = module.get(PrismaService) as jest.Mocked<PrismaService>
    fcm = module.get(FcmService) as jest.Mocked<FcmService>
    ordersService = module.get(OrdersService) as jest.Mocked<OrdersService>
  })

  // ─── createCart() ────────────────────────────────────────────────────────────

  describe('createCart()', () => {
    it('creates a new group cart and returns a deep link', async () => {
      const result = await service.createCart(CREATOR_ID)

      expect(result.token).toBe(TOKEN)
      expect(result.deepLink).toContain('hamama-customer://group/')
      expect(result.expiresAt).toBeTruthy()
    })
  })

  // ─── getCart() ───────────────────────────────────────────────────────────────

  describe('getCart()', () => {
    it('returns cart state for a valid token', async () => {
      const cart = makeCart()
      ;(prisma.groupCart.findUnique as jest.Mock).mockResolvedValue(cart)

      const result = await service.getCart(TOKEN)

      expect(result.token).toBe(TOKEN)
      expect(result.status).toBe('open')
      expect(result.participants).toHaveLength(1)
    })

    it('throws NotFoundException for an unknown token', async () => {
      ;(prisma.groupCart.findUnique as jest.Mock).mockResolvedValue(null)

      await expect(service.getCart('unknown-token')).rejects.toThrow(NotFoundException)
    })
  })

  // ─── joinCart() ──────────────────────────────────────────────────────────────

  describe('joinCart()', () => {
    it('allows a new participant to join an open cart', async () => {
      const cart = makeCart()
      ;(prisma.groupCart.findUnique as jest.Mock)
        .mockResolvedValueOnce(cart)          // initial check
        .mockResolvedValueOnce({ ...cart, participants: [makeParticipant(CREATOR_ID), makeParticipant(USER_B)] })
      ;(prisma.groupCartParticipant.create as jest.Mock).mockResolvedValue({})

      const result = await service.joinCart(TOKEN, USER_B)

      expect(result.joined).toBe(true)
      expect(result.token).toBe(TOKEN)
    })

    it('returns joined=false if user is already a participant', async () => {
      const cart = makeCart({ participants: [makeParticipant(CREATOR_ID), makeParticipant(USER_B)] })
      ;(prisma.groupCart.findUnique as jest.Mock).mockResolvedValue(cart)

      const result = await service.joinCart(TOKEN, USER_B)

      expect(result.joined).toBe(false)
    })

    it('throws BadRequestException when cart has 4 participants (AC3)', async () => {
      const cart = makeCart({
        participants: [
          makeParticipant(CREATOR_ID),
          makeParticipant(USER_B),
          makeParticipant(USER_C),
          makeParticipant(USER_D),
        ],
      })
      ;(prisma.groupCart.findUnique as jest.Mock).mockResolvedValue(cart)

      await expect(service.joinCart(TOKEN, 'user-5')).rejects.toThrow(BadRequestException)
    })

    it('throws BadRequestException when cart is expired', async () => {
      const cart = makeCart({ expiresAt: new Date(Date.now() - 1000) })
      ;(prisma.groupCart.findUnique as jest.Mock).mockResolvedValue(cart)

      await expect(service.joinCart(TOKEN, USER_B)).rejects.toThrow(BadRequestException)
    })
  })

  // ─── addItem() ───────────────────────────────────────────────────────────────

  describe('addItem()', () => {
    it('adds a product for an existing participant', async () => {
      const cart = makeCart()
      const cartWithItem = makeCart({ items: [makeItem()] })
      ;(prisma.groupCart.findUnique as jest.Mock)
        .mockResolvedValueOnce(cart)
        .mockResolvedValueOnce(cartWithItem)
      ;(prisma.product.findUnique as jest.Mock).mockResolvedValue(makeProduct())
      ;(prisma.groupCartItem.create as jest.Mock).mockResolvedValue({})
      ;(prisma.groupCart.update as jest.Mock).mockResolvedValue({})

      const result = await service.addItem(TOKEN, CREATOR_ID, { productId: PRODUCT_ID, quantity: 2 })

      expect(result.groupCart.items).toHaveLength(1)
    })

    it('throws ForbiddenException for non-participant', async () => {
      const cart = makeCart()
      ;(prisma.groupCart.findUnique as jest.Mock).mockResolvedValue(cart)
      ;(prisma.product.findUnique as jest.Mock).mockResolvedValue(makeProduct())

      await expect(service.addItem(TOKEN, USER_B, { productId: PRODUCT_ID, quantity: 1 }))
        .rejects.toThrow(ForbiddenException)
    })

    it('throws BadRequestException for unavailable product', async () => {
      const cart = makeCart()
      ;(prisma.groupCart.findUnique as jest.Mock).mockResolvedValue(cart)
      ;(prisma.product.findUnique as jest.Mock).mockResolvedValue(makeProduct({ isAvailable: false }))

      await expect(service.addItem(TOKEN, CREATOR_ID, { productId: PRODUCT_ID, quantity: 1 }))
        .rejects.toThrow(BadRequestException)
    })
  })

  // ─── removeItem() ────────────────────────────────────────────────────────────

  describe('removeItem()', () => {
    it('removes an item owned by the user', async () => {
      const cart = makeCart({ items: [makeItem(CREATOR_ID)] })
      const cartAfter = makeCart({ items: [] })
      ;(prisma.groupCart.findUnique as jest.Mock)
        .mockResolvedValueOnce(cart)
        .mockResolvedValueOnce(cartAfter)
      ;(prisma.groupCartItem.delete as jest.Mock).mockResolvedValue({})
      ;(prisma.groupCart.update as jest.Mock).mockResolvedValue({})

      const result = await service.removeItem(TOKEN, CREATOR_ID, ITEM_ID)

      expect(result.groupCart.items).toHaveLength(0)
    })

    it('throws ForbiddenException when trying to remove another user\'s item', async () => {
      const cart = makeCart({ items: [makeItem(USER_B)] })
      ;(prisma.groupCart.findUnique as jest.Mock).mockResolvedValue(cart)

      await expect(service.removeItem(TOKEN, CREATOR_ID, ITEM_ID))
        .rejects.toThrow(ForbiddenException)
    })
  })

  // ─── checkout() ──────────────────────────────────────────────────────────────

  describe('checkout()', () => {
    const checkoutDto = {
      deliveryAddressId: 'addr-1',
      paymentMethod: 'cash_on_delivery' as const,
    }

    it('delegates to OrdersService and marks cart as checked_out (AC5, AC6)', async () => {
      const cart = makeCart({ items: [makeItem(CREATOR_ID)] })
      ;(prisma.groupCart.findUnique as jest.Mock).mockResolvedValue(cart)
      ;(prisma.user.findUnique as jest.Mock).mockResolvedValue({ id: CREATOR_ID, neighborhoodId: 'hood-1' })
      ;(ordersService.createOrder as jest.Mock).mockResolvedValue({
        orderId: 'order-1',
        totalAmount: 35,
        deliveryFee: 15,
        estimatedDeliveryMinutes: { min: 20, max: 35 },
        paymentMethod: 'cash_on_delivery',
      })
      ;(prisma.groupCart.update as jest.Mock).mockResolvedValue({})
      ;(prisma.user.findMany as jest.Mock).mockResolvedValue([])

      const result = await service.checkout(TOKEN, CREATOR_ID, checkoutDto)

      expect(result.orderId).toBe('order-1')
      expect(ordersService.createOrder).toHaveBeenCalledTimes(1)
      expect(prisma.groupCart.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'checked_out' }) }),
      )
    })

    it('throws ForbiddenException when non-creator tries to checkout', async () => {
      const cart = makeCart({ items: [makeItem(CREATOR_ID)] })
      ;(prisma.groupCart.findUnique as jest.Mock).mockResolvedValue(cart)

      await expect(service.checkout(TOKEN, USER_B, checkoutDto)).rejects.toThrow(ForbiddenException)
    })

    it('throws BadRequestException when cart is empty', async () => {
      const cart = makeCart({ items: [] })
      ;(prisma.groupCart.findUnique as jest.Mock).mockResolvedValue(cart)

      await expect(service.checkout(TOKEN, CREATOR_ID, checkoutDto)).rejects.toThrow(BadRequestException)
    })
  })

  // ─── expireStaleGroupCarts() cron ────────────────────────────────────────────

  describe('expireStaleGroupCarts()', () => {
    it('expires open carts past their expiresAt (AC7)', async () => {
      ;(prisma.groupCart.updateMany as jest.Mock).mockResolvedValue({ count: 2 })

      await service.expireStaleGroupCarts()

      expect(prisma.groupCart.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'open' }),
          data: { status: 'expired' },
        }),
      )
    })
  })
})
