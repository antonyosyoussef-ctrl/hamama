/**
 * FlashDealsService unit tests — Story 11.5
 */
// Mock @nestjs/schedule before any imports so the missing `cron` dep doesn't break module load
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => {},
  CronExpression: {},
}))

import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common'
import { FlashDealsService } from '../flash-deals.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'

// ──────────────────────────────────────────────────────────────────────────────
// Mock helpers
// ──────────────────────────────────────────────────────────────────────────────

const MERCHANT_USER_ID = 'user-merchant-1'
const MERCHANT_ID = 'merchant-1'
const PRODUCT_ID = 'product-1'
const DEAL_ID = 'deal-1'
const NEIGHBORHOOD_ID = 'neighborhood-1'

const baseMerchant = {
  id: MERCHANT_ID,
  name: 'محل الاختبار',
  neighborhoodId: NEIGHBORHOOD_ID,
}

const baseProduct = {
  id: PRODUCT_ID,
  name: 'فول مدمس',
  price: { toNumber: () => 20 },
}

const dealIncludeResult = {
  id: DEAL_ID,
  merchantId: MERCHANT_ID,
  merchant: { name: 'محل الاختبار', neighborhoodId: NEIGHBORHOOD_ID },
  productId: PRODUCT_ID,
  product: { name: 'فول مدمس' },
  discountPercent: 20,
  originalPrice: { toNumber: () => 20 },
  dealPrice: { toNumber: () => 16 },
  note: null,
  status: 'active',
  startsAt: new Date('2026-05-07T20:00:00Z'),
  expiresAt: new Date('2026-05-07T22:00:00Z'),
  createdAt: new Date('2026-05-07T20:00:00Z'),
}

function makePrismaMock() {
  return {
    merchant: {
      findFirst: jest.fn(),
    },
    product: {
      findFirst: jest.fn(),
    },
    flashDeal: {
      count: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  }
}

function makeFcmMock() {
  return {
    sendToTopic: jest.fn().mockResolvedValue(true),
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Tests
// ──────────────────────────────────────────────────────────────────────────────

describe('FlashDealsService', () => {
  let service: FlashDealsService
  let prisma: ReturnType<typeof makePrismaMock>
  let fcm: ReturnType<typeof makeFcmMock>

  beforeEach(async () => {
    prisma = makePrismaMock()
    fcm = makeFcmMock()

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FlashDealsService,
        { provide: PrismaService, useValue: prisma },
        { provide: FcmService, useValue: fcm },
      ],
    }).compile()

    service = module.get<FlashDealsService>(FlashDealsService)
  })

  // ── createDeal ─────────────────────────────────────────────────────────────

  describe('createDeal', () => {
    beforeEach(() => {
      prisma.merchant.findFirst.mockResolvedValue(baseMerchant)
      prisma.flashDeal.count.mockResolvedValue(0)
      prisma.product.findFirst.mockResolvedValue(baseProduct)
      prisma.flashDeal.create.mockResolvedValue(dealIncludeResult)
    })

    it('creates a deal and returns mapped FlashDeal', async () => {
      const result = await service.createDeal(MERCHANT_USER_ID, {
        productId: PRODUCT_ID,
        discountPercent: 20,
        durationHours: 2,
      })

      expect(result.id).toBe(DEAL_ID)
      expect(result.discountPercent).toBe(20)
      expect(result.dealPrice).toBe(16)
      expect(result.status).toBe('active')
    })

    it('sends FCM topic notification on success', async () => {
      await service.createDeal(MERCHANT_USER_ID, {
        productId: PRODUCT_ID,
        discountPercent: 20,
        durationHours: 2,
      })

      await new Promise(resolve => setTimeout(resolve, 0)) // flush micro-task
      expect(fcm.sendToTopic).toHaveBeenCalledWith(
        `neighborhood_${NEIGHBORHOOD_ID}_customers`,
        expect.stringContaining('عرض فلاش'),
        expect.stringContaining('20%'),
        expect.objectContaining({ type: 'flash_deal', dealId: DEAL_ID }),
      )
    })

    it('throws BadRequestException when discount < 10', async () => {
      await expect(
        service.createDeal(MERCHANT_USER_ID, {
          productId: PRODUCT_ID,
          discountPercent: 5,
          durationHours: 2,
        }),
      ).rejects.toThrow(BadRequestException)
    })

    it('throws BadRequestException when discount > 70', async () => {
      await expect(
        service.createDeal(MERCHANT_USER_ID, {
          productId: PRODUCT_ID,
          discountPercent: 75,
          durationHours: 2,
        }),
      ).rejects.toThrow(BadRequestException)
    })

    it('throws BadRequestException when duration is invalid', async () => {
      await expect(
        service.createDeal(MERCHANT_USER_ID, {
          productId: PRODUCT_ID,
          discountPercent: 20,
          durationHours: 3 as never,
        }),
      ).rejects.toThrow(BadRequestException)
    })

    it('throws BadRequestException when note exceeds 60 chars', async () => {
      await expect(
        service.createDeal(MERCHANT_USER_ID, {
          productId: PRODUCT_ID,
          discountPercent: 20,
          durationHours: 2,
          note: 'أ'.repeat(61),
        }),
      ).rejects.toThrow(BadRequestException)
    })

    it('throws BadRequestException when merchant already has 3 active deals', async () => {
      prisma.flashDeal.count.mockResolvedValue(3)

      await expect(
        service.createDeal(MERCHANT_USER_ID, {
          productId: PRODUCT_ID,
          discountPercent: 20,
          durationHours: 2,
        }),
      ).rejects.toThrow(BadRequestException)
    })

    it('throws NotFoundException when merchant not found', async () => {
      prisma.merchant.findFirst.mockResolvedValue(null)

      await expect(
        service.createDeal(MERCHANT_USER_ID, {
          productId: PRODUCT_ID,
          discountPercent: 20,
          durationHours: 2,
        }),
      ).rejects.toThrow(NotFoundException)
    })
  })

  // ── getMerchantDeals ───────────────────────────────────────────────────────

  describe('getMerchantDeals', () => {
    it('returns empty array when merchant not found', async () => {
      prisma.merchant.findFirst.mockResolvedValue(null)
      const result = await service.getMerchantDeals(MERCHANT_USER_ID)
      expect(result).toEqual([])
    })

    it('returns mapped deals for merchant', async () => {
      prisma.merchant.findFirst.mockResolvedValue({ id: MERCHANT_ID })
      prisma.flashDeal.findMany.mockResolvedValue([dealIncludeResult])

      const result = await service.getMerchantDeals(MERCHANT_USER_ID)
      expect(result).toHaveLength(1)
      expect(result[0].id).toBe(DEAL_ID)
    })
  })

  // ── cancelDeal ─────────────────────────────────────────────────────────────

  describe('cancelDeal', () => {
    it('cancels own active deal', async () => {
      prisma.merchant.findFirst.mockResolvedValue({ id: MERCHANT_ID })
      prisma.flashDeal.findFirst.mockResolvedValue(dealIncludeResult)
      prisma.flashDeal.update.mockResolvedValue({ ...dealIncludeResult, status: 'cancelled' })

      const result = await service.cancelDeal(MERCHANT_USER_ID, DEAL_ID)
      expect(result.status).toBe('cancelled')
    })

    it('throws ForbiddenException when deal belongs to another merchant', async () => {
      prisma.merchant.findFirst.mockResolvedValue({ id: 'other-merchant' })
      prisma.flashDeal.findFirst.mockResolvedValue(dealIncludeResult) // merchantId = MERCHANT_ID

      await expect(service.cancelDeal(MERCHANT_USER_ID, DEAL_ID)).rejects.toThrow(ForbiddenException)
    })

    it('throws NotFoundException when deal not found', async () => {
      prisma.merchant.findFirst.mockResolvedValue({ id: MERCHANT_ID })
      prisma.flashDeal.findFirst.mockResolvedValue(null)

      await expect(service.cancelDeal(MERCHANT_USER_ID, DEAL_ID)).rejects.toThrow(NotFoundException)
    })

    it('throws BadRequestException when deal is not active', async () => {
      prisma.merchant.findFirst.mockResolvedValue({ id: MERCHANT_ID })
      prisma.flashDeal.findFirst.mockResolvedValue({ ...dealIncludeResult, status: 'expired' })

      await expect(service.cancelDeal(MERCHANT_USER_ID, DEAL_ID)).rejects.toThrow(BadRequestException)
    })
  })

  // ── getActiveDealPriceForProduct ───────────────────────────────────────────

  describe('getActiveDealPriceForProduct', () => {
    it('returns null when no active deal exists', async () => {
      prisma.flashDeal.findFirst.mockResolvedValue(null)
      const result = await service.getActiveDealPriceForProduct(PRODUCT_ID)
      expect(result).toBeNull()
    })

    it('returns dealId and dealPrice when active deal exists', async () => {
      prisma.flashDeal.findFirst.mockResolvedValue({
        id: DEAL_ID,
        dealPrice: { toNumber: () => 16 },
      })

      const result = await service.getActiveDealPriceForProduct(PRODUCT_ID)
      expect(result).toEqual({ dealId: DEAL_ID, dealPrice: 16 })
    })
  })

  // ── expireStaleDeals (cron) ────────────────────────────────────────────────

  describe('expireStaleDeals', () => {
    it('updates expired deals to status expired', async () => {
      prisma.flashDeal.updateMany.mockResolvedValue({ count: 2 })
      await service.expireStaleDeals()
      expect(prisma.flashDeal.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'active' }),
          data: { status: 'expired' },
        }),
      )
    })

    it('does nothing when no deals to expire', async () => {
      prisma.flashDeal.updateMany.mockResolvedValue({ count: 0 })
      await expect(service.expireStaleDeals()).resolves.not.toThrow()
    })
  })
})
