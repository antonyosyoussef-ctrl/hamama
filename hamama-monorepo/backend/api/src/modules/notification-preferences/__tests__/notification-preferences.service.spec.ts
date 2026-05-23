/**
 * NotificationPreferencesService unit tests — Story 13-4
 */
import { NotificationPreferencesService } from '../notification-preferences.service'
import { PrismaService } from '../../../prisma/prisma.service'

const buildPrisma = () => ({
  notificationPreference: {
    findUnique: jest.fn(),
    upsert: jest.fn().mockResolvedValue({}),
  },
})

describe('NotificationPreferencesService', () => {
  describe('getPreferences', () => {
    it('returns default preferences when no row exists', async () => {
      const prisma = buildPrisma()
      const svc = new NotificationPreferencesService(prisma as unknown as PrismaService)
      prisma.notificationPreference.findUnique.mockResolvedValue(null)

      const prefs = await svc.getPreferences('u1')

      expect(prefs.order_status).toBe(true)
      expect(prefs.order_ready).toBe(true)
      expect(prefs.survey).toBe(false)
    })

    it('returns stored preferences when row exists', async () => {
      const prisma = buildPrisma()
      const svc = new NotificationPreferencesService(prisma as unknown as PrismaService)
      prisma.notificationPreference.findUnique.mockResolvedValue({
        userId: 'u1',
        preferences: { order_status: true, order_ready: true, promotions: false, loyalty_points: true, merchant_news: false, survey: false, merchant_orders: true, merchant_payout: true, driver_pickup: true },
      })

      const prefs = await svc.getPreferences('u1')
      expect(prefs.promotions).toBe(false)
      expect(prefs.merchant_news).toBe(false)
    })
  })

  describe('updatePreferences', () => {
    it('merges updates and persists to DB', async () => {
      const prisma = buildPrisma()
      const svc = new NotificationPreferencesService(prisma as unknown as PrismaService)
      prisma.notificationPreference.findUnique.mockResolvedValue(null)

      const result = await svc.updatePreferences('u1', { promotions: false })

      expect(result.promotions).toBe(false)
      expect(prisma.notificationPreference.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: 'u1' } }),
      )
    })

    it('forces critical categories to true even if user disables them', async () => {
      const prisma = buildPrisma()
      const svc = new NotificationPreferencesService(prisma as unknown as PrismaService)
      prisma.notificationPreference.findUnique.mockResolvedValue(null)

      const result = await svc.updatePreferences('u1', {
        order_status: false,
        order_ready: false,
        driver_pickup: false,
        merchant_orders: false,
      })

      // Critical categories must remain true
      expect(result.order_status).toBe(true)
      expect(result.order_ready).toBe(true)
      expect(result.driver_pickup).toBe(true)
      expect(result.merchant_orders).toBe(true)
    })

    it('allows disabling non-critical categories', async () => {
      const prisma = buildPrisma()
      const svc = new NotificationPreferencesService(prisma as unknown as PrismaService)
      prisma.notificationPreference.findUnique.mockResolvedValue(null)

      const result = await svc.updatePreferences('u1', {
        promotions: false,
        survey: false,
        merchant_news: false,
      })

      expect(result.promotions).toBe(false)
      expect(result.survey).toBe(false)
      expect(result.merchant_news).toBe(false)
    })
  })
})
