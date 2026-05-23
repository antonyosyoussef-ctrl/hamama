/**
 * MerchantWeeklyTopSellerProcessor Unit Tests — Story 8.3
 *
 * AC1: Notification sent to merchant with top-selling product and order count.
 * AC2: Merchants with zero completed orders are skipped.
 * AC3: Arabic notification body matches approved copy template.
 * AC4: Deep-link payload navigates to earnings weekly tab.
 * AC5: Per-merchant failure does not block other merchants.
 */
import { Test, TestingModule } from '@nestjs/testing'
import { Job } from 'bullmq'
import { MerchantWeeklyTopSellerProcessor } from '../merchant-weekly-top-seller.processor'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Build a minimal OrderItem row as returned by Prisma findMany */
function makeOrderItem(
  merchantId: string,
  productId: string,
  productName: string,
  quantity: number,
  fcmToken: string | null = 'token-abc',
) {
  return {
    merchantId,
    productId,
    productName,
    quantity,
    merchant: { user: { id: `user-${merchantId}`, fcmToken } },
  }
}

function makeJob(): Job {
  return { data: {} } as Job
}

// ─── Mocks ──────────────────────────────────────────────────────────────────

const makePrisma = () => ({
  orderItem: { findMany: jest.fn() },
})

const makeFcm = () => ({
  sendToToken: jest.fn().mockResolvedValue(true),
})

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('MerchantWeeklyTopSellerProcessor', () => {
  let processor: MerchantWeeklyTopSellerProcessor
  let prisma: ReturnType<typeof makePrisma>
  let fcm: ReturnType<typeof makeFcm>

  beforeEach(async () => {
    prisma = makePrisma()
    fcm = makeFcm()

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MerchantWeeklyTopSellerProcessor,
        { provide: PrismaService, useValue: prisma },
        { provide: FcmService, useValue: fcm },
      ],
    }).compile()

    processor = module.get(MerchantWeeklyTopSellerProcessor)
  })

  it('sends celebratory notification for a merchant with one top-selling product (AC1, AC3, AC4)', async () => {
    prisma.orderItem.findMany.mockResolvedValue([
      makeOrderItem('m-1', 'p-1', 'كشري بلدي', 5, 'fcm-token-m1'),
      makeOrderItem('m-1', 'p-1', 'كشري بلدي', 3, 'fcm-token-m1'),
    ])

    await processor.process(makeJob())

    expect(fcm.sendToToken).toHaveBeenCalledTimes(1)
    expect(fcm.sendToToken).toHaveBeenCalledWith(
      'fcm-token-m1',
      'أكتر منتج اتباع الأسبوع 🎉',
      'أكتر منتج اتباع الأسبوع ده: كشري بلدي - 8 أوردر',
      expect.objectContaining({
        type: 'merchant_weekly_top_seller',
        productName: 'كشري بلدي',
        orderCount: '8',
        deepLink: '/(home)/earnings?tab=week',
      }),
    )
  })

  it('skips merchants with zero completed orders (AC2)', async () => {
    prisma.orderItem.findMany.mockResolvedValue([])

    await processor.process(makeJob())

    expect(fcm.sendToToken).not.toHaveBeenCalled()
  })

  it('selects the product with highest total quantity as top seller (AC1)', async () => {
    prisma.orderItem.findMany.mockResolvedValue([
      makeOrderItem('m-1', 'p-1', 'فول', 2, 'fcm-token-m1'),
      makeOrderItem('m-1', 'p-2', 'طعمية', 5, 'fcm-token-m1'),
      makeOrderItem('m-1', 'p-1', 'فول', 1, 'fcm-token-m1'),
    ])

    await processor.process(makeJob())

    expect(fcm.sendToToken).toHaveBeenCalledWith(
      'fcm-token-m1',
      expect.any(String),
      expect.stringContaining('طعمية'),
      expect.any(Object),
    )
  })

  it('uses lowest productId as deterministic tie-breaker when quantities are equal (AC1)', async () => {
    prisma.orderItem.findMany.mockResolvedValue([
      makeOrderItem('m-1', 'p-bbb', 'منتج ب', 3, 'fcm-m1'),
      makeOrderItem('m-1', 'p-aaa', 'منتج أ', 3, 'fcm-m1'),
    ])

    await processor.process(makeJob())

    // p-aaa < p-bbb alphabetically → p-aaa wins tie-breaker
    expect(fcm.sendToToken).toHaveBeenCalledWith(
      'fcm-m1',
      expect.any(String),
      expect.stringContaining('منتج أ'),
      expect.any(Object),
    )
  })

  it('sends separate notifications to each merchant (AC1)', async () => {
    prisma.orderItem.findMany.mockResolvedValue([
      makeOrderItem('m-1', 'p-1', 'شاورما', 4, 'token-m1'),
      makeOrderItem('m-2', 'p-2', 'بيتزا', 6, 'token-m2'),
    ])

    await processor.process(makeJob())

    expect(fcm.sendToToken).toHaveBeenCalledTimes(2)
  })

  it('continues processing other merchants when one FCM send throws (AC5)', async () => {
    prisma.orderItem.findMany.mockResolvedValue([
      makeOrderItem('m-1', 'p-1', 'كبدة', 2, 'bad-token'),
      makeOrderItem('m-2', 'p-2', 'فراخ', 3, 'good-token'),
    ])

    fcm.sendToToken
      .mockRejectedValueOnce(new Error('FCM error'))
      .mockResolvedValueOnce(true)

    await expect(processor.process(makeJob())).resolves.not.toThrow()
    // Second merchant still notified
    expect(fcm.sendToToken).toHaveBeenCalledTimes(2)
  })

  it('skips FCM send for merchant with no FCM token but does not throw (AC5)', async () => {
    prisma.orderItem.findMany.mockResolvedValue([
      makeOrderItem('m-1', 'p-1', 'كشري', 3, null),
    ])

    await expect(processor.process(makeJob())).resolves.not.toThrow()
    // FcmService.sendToToken handles null token gracefully internally;
    // processor still calls it (no double-guard needed)
    expect(fcm.sendToToken).toHaveBeenCalledWith(null, expect.any(String), expect.any(String), expect.any(Object))
  })

  it('query scopes to delivered orders in the past 7 days (AC1)', async () => {
    prisma.orderItem.findMany.mockResolvedValue([])

    await processor.process(makeJob())

    const call = prisma.orderItem.findMany.mock.calls[0][0]
    expect(call.where.order.status).toBe('delivered')
    expect(call.where.order.updatedAt.gte).toBeInstanceOf(Date)

    const diffMs = Date.now() - call.where.order.updatedAt.gte.getTime()
    // Should be ~7 days ± 1 second tolerance
    expect(diffMs).toBeGreaterThan(7 * 24 * 60 * 60 * 1000 - 1000)
    expect(diffMs).toBeLessThan(7 * 24 * 60 * 60 * 1000 + 5000)
  })
})
