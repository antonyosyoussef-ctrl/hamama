/**
 * SavedCardsService unit tests — Story 13-3
 */
import { NotFoundException, BadRequestException } from '@nestjs/common'
import { SavedCardsService } from '../saved-cards.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { PaymobService } from '../../payments/paymob.service'

const buildPrisma = (overrides: Record<string, unknown> = {}) => ({
  user: {
    findFirst: jest.fn(),
  },
  order: {
    findFirst: jest.fn(),
  },
  savedCard: {
    upsert: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
  },
  ...overrides,
})

const buildPaymob = () => ({
  authenticate: jest.fn().mockResolvedValue('auth-token'),
  registerOrder: jest.fn().mockResolvedValue('pmob-order-123'),
  requestPaymentKey: jest.fn().mockResolvedValue('pay-key-xyz'),
})

describe('SavedCardsService', () => {
  describe('initiateCardPayment', () => {
    it('returns iframeUrl and paymobOrderId on success', async () => {
      const prisma = buildPrisma()
      const paymob = buildPaymob()
      const svc = new SavedCardsService(
        prisma as unknown as PrismaService,
        paymob as unknown as PaymobService,
      )

      prisma.user.findFirst.mockResolvedValue({ id: 'u1', phone: '01012345678' })
      prisma.order.findFirst.mockResolvedValue({ id: 'o1', customerId: 'u1', totalAmount: 150.5 })

      const result = await svc.initiateCardPayment('u1', 'o1', true)

      expect(result.paymobOrderId).toBe('pmob-order-123')
      expect(result.iframeUrl).toContain('payment_token=pay-key-xyz')
      expect(paymob.authenticate).toHaveBeenCalled()
      expect(paymob.registerOrder).toHaveBeenCalledWith('auth-token', 15050, 'o1')
    })

    it('throws NotFoundException when customer not found', async () => {
      const prisma = buildPrisma()
      const paymob = buildPaymob()
      const svc = new SavedCardsService(
        prisma as unknown as PrismaService,
        paymob as unknown as PaymobService,
      )
      prisma.user.findFirst.mockResolvedValue(null)

      await expect(svc.initiateCardPayment('bad-uid', 'o1', false)).rejects.toThrow(NotFoundException)
    })

    it('throws NotFoundException when order not found', async () => {
      const prisma = buildPrisma()
      const paymob = buildPaymob()
      const svc = new SavedCardsService(
        prisma as unknown as PrismaService,
        paymob as unknown as PaymobService,
      )
      prisma.user.findFirst.mockResolvedValue({ id: 'u1', phone: '01012345678' })
      prisma.order.findFirst.mockResolvedValue(null)

      await expect(svc.initiateCardPayment('u1', 'bad-order', false)).rejects.toThrow(NotFoundException)
    })
  })

  describe('getSavedCards', () => {
    it('returns array of saved cards for user', async () => {
      const prisma = buildPrisma()
      const paymob = buildPaymob()
      const svc = new SavedCardsService(
        prisma as unknown as PrismaService,
        paymob as unknown as PaymobService,
      )
      const cards = [
        { id: 'c1', last4: '4321', cardType: 'visa', expiryMM: 12, expiryYY: 28, isDefault: true },
      ]
      prisma.savedCard.findMany.mockResolvedValue(cards)

      const result = await svc.getSavedCards('u1')
      expect(result).toHaveLength(1)
      expect(result[0]).toMatchObject({ id: 'c1', last4: '4321', cardType: 'visa' })
    })

    it('returns empty array when customer has no saved cards', async () => {
      const prisma = buildPrisma()
      const paymob = buildPaymob()
      const svc = new SavedCardsService(
        prisma as unknown as PrismaService,
        paymob as unknown as PaymobService,
      )
      prisma.savedCard.findMany.mockResolvedValue([])

      const result = await svc.getSavedCards('new-user')
      expect(result).toEqual([])
    })
  })

  describe('deleteSavedCard', () => {
    it('soft-deletes card when owner matches', async () => {
      const prisma = buildPrisma()
      const paymob = buildPaymob()
      const svc = new SavedCardsService(
        prisma as unknown as PrismaService,
        paymob as unknown as PaymobService,
      )
      prisma.savedCard.findFirst.mockResolvedValue({ id: 'c1', customerId: 'u1', isDeleted: false })
      prisma.savedCard.update.mockResolvedValue({})

      await svc.deleteSavedCard('u1', 'c1')

      expect(prisma.savedCard.update).toHaveBeenCalledWith({
        where: { id: 'c1' },
        data: { isDeleted: true },
      })
    })

    it('throws NotFoundException when card not found for this user', async () => {
      const prisma = buildPrisma()
      const paymob = buildPaymob()
      const svc = new SavedCardsService(
        prisma as unknown as PrismaService,
        paymob as unknown as PaymobService,
      )
      prisma.savedCard.findFirst.mockResolvedValue(null)

      await expect(svc.deleteSavedCard('u1', 'bad-card')).rejects.toThrow(NotFoundException)
    })
  })
})
