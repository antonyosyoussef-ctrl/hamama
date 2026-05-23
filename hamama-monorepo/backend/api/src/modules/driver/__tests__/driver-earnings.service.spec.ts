/**
 * DriverService Unit Tests — Story 6.5: Driver Earnings Dashboard
 *
 * Tests: period filtering, ownership enforcement, totals calculation, pagination.
 */
import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException } from '@nestjs/common'
import { getQueueToken } from '@nestjs/bullmq'
import { DriverService, CASHOUT_QUEUE } from '../driver.service'
import { DriverTierService } from '../driver-tier.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { StorageService } from '../../storage/storage.service'

const DRIVER_ID = 'driver-uuid-1'
const USER_ID = 'user-uuid-1'

const mockDriver = {
  id: DRIVER_ID,
  userId: USER_ID,
  isVerified: true,
  vodafoneCashPhone: '01012345678',
  walletBalanceEGP: 75.5,
}

const makeOrder = (id: string, deliveryFee: number, updatedAt: Date) => ({
  id,
  status: 'delivered',
  totalAmount: 200,
  deliveryFee,
  updatedAt,
  deliveryAddress: { label: 'المنطقة أ' },
  pickupStops: [{ stopOrder: 1, merchant: { name: 'متجر أ' } }],
})

describe('DriverService — getEarnings (Story 6.5)', () => {
  let service: DriverService
  let prisma: jest.Mocked<PrismaService>

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DriverService,
        {
          provide: PrismaService,
          useValue: {
            driver: { findUnique: jest.fn() },
            driverCashout: {
              findUnique: jest.fn(),
              findFirst: jest.fn(),
              create: jest.fn(),
            },
            order: {
              count: jest.fn(),
              findMany: jest.fn(),
            },
            $transaction: jest.fn(),
          },
        },
        {
          provide: StorageService,
          useValue: { uploadFile: jest.fn() },
        },
        {
          provide: DriverTierService,
          useValue: { getTierProgressMetrics: jest.fn().mockResolvedValue({ tier: 'standard', starProgress: 0 }) },
        },
        {
          provide: getQueueToken(CASHOUT_QUEUE),
          useValue: { add: jest.fn() },
        },
      ],
    }).compile()

    service = module.get(DriverService)
    prisma = module.get(PrismaService) as jest.Mocked<PrismaService>
  })

  // ─── Driver not found ──────────────────────────────────────────────────────

  it('throws BadRequestException when driver does not exist', async () => {
    (prisma.driver.findUnique as jest.Mock).mockResolvedValue(null)

    await expect(service.getEarnings('unknown-uid', 'today')).rejects.toThrow(
      BadRequestException,
    )
  })

  // ─── Period filtering ──────────────────────────────────────────────────────

  it('passes a gte date filter for "today" period', async () => {
    (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockDriver)

    const now = new Date()
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)

    const orders = [makeOrder('o1', 15, new Date())]
    ;(prisma.order.count as jest.Mock).mockResolvedValue(1)
    ;(prisma.order.findMany as jest.Mock)
      .mockResolvedValueOnce(orders)   // paginated page
      .mockResolvedValueOnce(orders)   // all delivered for totals

    await service.getEarnings(USER_ID, 'today')

    const countCall = (prisma.order.count as jest.Mock).mock.calls[0][0]
    expect(countCall.where.updatedAt.gte.getTime()).toBeGreaterThanOrEqual(todayStart.getTime())
    expect(countCall.where.driverId).toBe(DRIVER_ID)
    expect(countCall.where.status).toBe('delivered')
  })

  it('passes a gte date filter for "week" period', async () => {
    (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockDriver)
    ;(prisma.order.count as jest.Mock).mockResolvedValue(0)
    ;(prisma.order.findMany as jest.Mock).mockResolvedValue([])

    await service.getEarnings(USER_ID, 'week')

    const countCall = (prisma.order.count as jest.Mock).mock.calls[0][0]
    // Week start should be within the last 7 days
    const msInWeek = 7 * 24 * 60 * 60 * 1000
    expect(Date.now() - countCall.where.updatedAt.gte.getTime()).toBeLessThanOrEqual(msInWeek)
  })

  it('passes a gte date filter for "month" period', async () => {
    (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockDriver)
    ;(prisma.order.count as jest.Mock).mockResolvedValue(0)
    ;(prisma.order.findMany as jest.Mock).mockResolvedValue([])

    await service.getEarnings(USER_ID, 'month')

    const countCall = (prisma.order.count as jest.Mock).mock.calls[0][0]
    const periodStart = countCall.where.updatedAt.gte as Date
    const now = new Date()
    expect(periodStart.getDate()).toBe(1)
    expect(periodStart.getMonth()).toBe(now.getMonth())
    expect(periodStart.getFullYear()).toBe(now.getFullYear())
  })

  // ─── Ownership enforcement ─────────────────────────────────────────────────

  it('queries only orders belonging to the authenticated driver', async () => {
    (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockDriver)
    ;(prisma.order.count as jest.Mock).mockResolvedValue(0)
    ;(prisma.order.findMany as jest.Mock).mockResolvedValue([])

    await service.getEarnings(USER_ID, 'today')

    const findManyCall = (prisma.order.findMany as jest.Mock).mock.calls[0][0]
    expect(findManyCall.where.driverId).toBe(DRIVER_ID)
  })

  // ─── Totals calculation ────────────────────────────────────────────────────

  it('sums delivery fees for the period summary', async () => {
    (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockDriver)

    const orders = [
      makeOrder('o1', 15, new Date()),
      makeOrder('o2', 20, new Date()),
    ]
    ;(prisma.order.count as jest.Mock).mockResolvedValue(2)
    ;(prisma.order.findMany as jest.Mock)
      .mockResolvedValueOnce(orders)   // paginated page
      .mockResolvedValueOnce(orders)   // all delivered for totals

    const result = await service.getEarnings(USER_ID, 'today')

    expect(result.summary.periodEGP).toBe(35)
    expect(result.summary.completedOrders).toBe(2)
    expect(result.summary.currency).toBe('EGP')
    expect(result.summary.distanceUnit).toBe('km')
  })

  it('reflects availableBalanceEGP from driver wallet', async () => {
    (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockDriver)
    ;(prisma.order.count as jest.Mock).mockResolvedValue(0)
    ;(prisma.order.findMany as jest.Mock).mockResolvedValue([])

    const result = await service.getEarnings(USER_ID, 'today')

    expect(result.summary.availableBalanceEGP).toBe(75.5)
  })

  // ─── Pagination ────────────────────────────────────────────────────────────

  it('respects page and pageSize for order list', async () => {
    (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockDriver)
    ;(prisma.order.count as jest.Mock).mockResolvedValue(50)
    ;(prisma.order.findMany as jest.Mock).mockResolvedValue([makeOrder('o10', 15, new Date())])

    const result = await service.getEarnings(USER_ID, 'month', 2, 10)

    const paginatedCall = (prisma.order.findMany as jest.Mock).mock.calls[0][0]
    expect(paginatedCall.skip).toBe(10)
    expect(paginatedCall.take).toBe(10)
    expect(result.page).toBe(2)
    expect(result.pageSize).toBe(10)
    expect(result.totalOrders).toBe(50)
  })

  it('caps pageSize at 50', async () => {
    (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockDriver)
    ;(prisma.order.count as jest.Mock).mockResolvedValue(0)
    ;(prisma.order.findMany as jest.Mock).mockResolvedValue([])

    await service.getEarnings(USER_ID, 'today', 1, 200)

    const paginatedCall = (prisma.order.findMany as jest.Mock).mock.calls[0][0]
    expect(paginatedCall.take).toBe(50)
  })

  // ─── Empty period ──────────────────────────────────────────────────────────

  it('returns empty orders array and zero totals when no deliveries in period', async () => {
    (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockDriver)
    ;(prisma.order.count as jest.Mock).mockResolvedValue(0)
    ;(prisma.order.findMany as jest.Mock).mockResolvedValue([])

    const result = await service.getEarnings(USER_ID, 'today')

    expect(result.orders).toHaveLength(0)
    expect(result.summary.completedOrders).toBe(0)
    expect(result.summary.periodEGP).toBe(0)
    expect(result.totalOrders).toBe(0)
  })

  // ─── Order row mapping ─────────────────────────────────────────────────────

  it('maps order rows with correct fields', async () => {
    (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockDriver)

    const deliveredAt = new Date('2026-04-25T10:00:00.000Z')
    const orders = [makeOrder('o1', 15, deliveredAt)]
    ;(prisma.order.count as jest.Mock).mockResolvedValue(1)
    ;(prisma.order.findMany as jest.Mock)
      .mockResolvedValueOnce(orders)
      .mockResolvedValueOnce(orders)

    const result = await service.getEarnings(USER_ID, 'today')

    expect(result.orders[0]).toMatchObject({
      orderId: 'o1',
      deliveredAt: deliveredAt.toISOString(),
      earningsEGP: 15,
      pickupAddress: 'متجر أ',
      deliveryAddress: 'المنطقة أ',
      orderValueEGP: 200,
    })
  })
})
