/**
 * AdminBiService unit tests — Story 13-5
 */
import { NotFoundException } from '@nestjs/common'
import { AdminBiService } from '../admin-bi.service'
import { PrismaService } from '../../../prisma/prisma.service'

const buildPrisma = () => ({
  city: {
    findFirst: jest.fn(),
  },
  neighborhood: {
    findFirst: jest.fn(),
  },
  $queryRaw: jest.fn(),
})

describe('AdminBiService', () => {
  describe('getCityKpi', () => {
    it('throws NotFoundException when city not found', async () => {
      const prisma = buildPrisma()
      const svc = new AdminBiService(prisma as unknown as PrismaService)
      prisma.city.findFirst.mockResolvedValue(null)

      await expect(svc.getCityKpi('bad-city', 30)).rejects.toThrow(NotFoundException)
    })

    it('returns mapped KPI summary', async () => {
      const prisma = buildPrisma()
      const svc = new AdminBiService(prisma as unknown as PrismaService)
      prisma.city.findFirst.mockResolvedValue({ id: 'city1', nameAr: 'القاهرة' })
      prisma.$queryRaw
        .mockResolvedValueOnce([
          {
            total_orders: BigInt(100),
            total_revenue: '5000.00',
            active_customers: BigInt(80),
            cancellation_count: BigInt(10),
            avg_delivery_minutes: '25.5',
          },
        ])
        .mockResolvedValueOnce([{ active_merchants: BigInt(15) }])

      const result = await svc.getCityKpi('city1', 30)

      expect(result.totalOrders).toBe(100)
      expect(result.totalRevenueEgp).toBe(5000)
      expect(result.activeCustomers).toBe(80)
      expect(result.activeMerchants).toBe(15)
      expect(result.avgDeliveryMinutes).toBe(26) // Math.round(25.5)
      expect(result.cancellationRatePct).toBe(10)
      expect(result.cityName).toBe('القاهرة')
    })

    it('computes 0% cancellation when no orders', async () => {
      const prisma = buildPrisma()
      const svc = new AdminBiService(prisma as unknown as PrismaService)
      prisma.city.findFirst.mockResolvedValue({ id: 'city1', nameAr: 'القاهرة' })
      prisma.$queryRaw
        .mockResolvedValueOnce([
          {
            total_orders: BigInt(0),
            total_revenue: '0',
            active_customers: BigInt(0),
            cancellation_count: BigInt(0),
            avg_delivery_minutes: null,
          },
        ])
        .mockResolvedValueOnce([{ active_merchants: BigInt(0) }])

      const result = await svc.getCityKpi('city1', 7)
      expect(result.cancellationRatePct).toBe(0)
      expect(result.avgDeliveryMinutes).toBe(0)
    })
  })

  describe('getNeighborhoodFunnel', () => {
    it('throws NotFoundException when neighborhood not found', async () => {
      const prisma = buildPrisma()
      const svc = new AdminBiService(prisma as unknown as PrismaService)
      prisma.neighborhood.findFirst.mockResolvedValue(null)

      await expect(svc.getNeighborhoodFunnel('bad-nbh')).rejects.toThrow(NotFoundException)
    })

    it('returns funnel with conversion rate', async () => {
      const prisma = buildPrisma()
      const svc = new AdminBiService(prisma as unknown as PrismaService)
      prisma.neighborhood.findFirst.mockResolvedValue({ id: 'n1', displayNameAr: 'مدينة نصر' })
      prisma.$queryRaw.mockResolvedValueOnce([
        { impressions: BigInt(50), orders: BigInt(40) },
      ])

      const result = await svc.getNeighborhoodFunnel('n1')

      expect(result.neighborhoodId).toBe('n1')
      expect(result.orders).toBe(40)
      expect(result.conversionRatePct).toBeGreaterThanOrEqual(0)
    })
  })
})
