/**
 * LoyaltyService Unit Tests — Story 11.4: حمامة بوينتس
 */
// Mock @nestjs/schedule so the @Cron decorator is a no-op in unit tests
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  CronExpression: {},
}))

import { Test } from '@nestjs/testing'
import { LoyaltyService } from '../loyalty.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { FcmService } from '../../fcm/fcm.service'
import { BadRequestException } from '@nestjs/common'

// Minimal mock helpers
const mockPrisma = {
  loyaltyAccount: {
    findUnique: jest.fn(),
    upsert: jest.fn(),
  },
  loyaltyTransaction: {
    create: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
  },
  $queryRaw: jest.fn(),
  $transaction: jest.fn((cb: (tx: unknown) => unknown) =>
    cb({
      loyaltyAccount: {
        upsert: mockPrisma.loyaltyAccount.upsert,
        findUnique: mockPrisma.loyaltyAccount.findUnique,
        update: jest.fn(),
      },
      loyaltyTransaction: {
        create: mockPrisma.loyaltyTransaction.create,
      },
    }),
  ),
}

const mockFcm = {
  sendToToken: jest.fn(),
}

async function buildService() {
  const mod = await Test.createTestingModule({
    providers: [
      LoyaltyService,
      { provide: PrismaService, useValue: mockPrisma },
      { provide: FcmService, useValue: mockFcm },
    ],
  }).compile()
  return mod.get(LoyaltyService)
}

beforeEach(() => {
  jest.clearAllMocks()
})

describe('LoyaltyService.getBalance', () => {
  it('returns 0 balance when account does not exist', async () => {
    mockPrisma.loyaltyAccount.findUnique.mockResolvedValue(null)
    const svc = await buildService()
    const res = await svc.getBalance('user-1')
    expect(res.balance).toBe(0)
  })

  it('returns the stored balance', async () => {
    mockPrisma.loyaltyAccount.findUnique.mockResolvedValue({ balance: 120, updatedAt: new Date() })
    const svc = await buildService()
    const res = await svc.getBalance('user-1')
    expect(res.balance).toBe(120)
  })
})

describe('LoyaltyService.creditPoints', () => {
  it('earns floor(subtotal * 0.01) points', async () => {
    mockPrisma.loyaltyAccount.upsert.mockResolvedValue({ id: 'acc-1', balance: 3 })
    mockPrisma.loyaltyTransaction.create.mockResolvedValue({})
    const svc = await buildService()
    await svc.creditPoints('user-1', 'order-1', 350) // 350 * 0.01 = 3 (floor)
    expect(mockPrisma.loyaltyAccount.upsert).toHaveBeenCalled()
    const upsertCall = mockPrisma.loyaltyAccount.upsert.mock.calls[0][0]
    expect(upsertCall.update.balance.increment).toBe(3)
  })

  it('does not credit 0 points for tiny subtotal', async () => {
    const svc = await buildService()
    await svc.creditPoints('user-1', 'order-1', 5) // 5 * 0.01 = 0 (floor)
    expect(mockPrisma.loyaltyAccount.upsert).not.toHaveBeenCalled()
  })
})

describe('LoyaltyService.getRedemptionAmount', () => {
  it('returns 0 if balance below MIN (10)', async () => {
    mockPrisma.loyaltyAccount.findUnique.mockResolvedValue({ balance: 9 })
    const svc = await buildService()
    const amt = await svc.getRedemptionAmount('user-1')
    expect(amt).toBe(0)
  })

  it('returns min(balance, 50) when balance ≥ 10', async () => {
    mockPrisma.loyaltyAccount.findUnique.mockResolvedValue({ balance: 30 })
    const svc = await buildService()
    const amt = await svc.getRedemptionAmount('user-1')
    expect(amt).toBe(30)
  })

  it('caps at 50 when balance > 50', async () => {
    mockPrisma.loyaltyAccount.findUnique.mockResolvedValue({ balance: 200 })
    const svc = await buildService()
    const amt = await svc.getRedemptionAmount('user-1')
    expect(amt).toBe(50)
  })
})

describe('LoyaltyService.redeemPoints', () => {
  it('throws BadRequestException if pointsToRedeem > balance', async () => {
    const mockTx = {
      loyaltyAccount: { findUnique: jest.fn().mockResolvedValue({ id: 'acc-1', balance: 5 }), update: jest.fn() },
      loyaltyTransaction: { create: jest.fn() },
    }
    const svc = await buildService()
    await expect(svc.redeemPoints('user-1', 'order-1', 10, mockTx as any)).rejects.toThrow(BadRequestException)
  })

  it('deducts points from balance', async () => {
    const mockTx = {
      loyaltyAccount: {
        findUnique: jest.fn().mockResolvedValue({ id: 'acc-1', balance: 30 }),
        update: jest.fn().mockResolvedValue({}),
      },
      loyaltyTransaction: { create: jest.fn().mockResolvedValue({}) },
    }
    const svc = await buildService()
    await svc.redeemPoints('user-1', 'order-1', 20, mockTx as any)
    expect(mockTx.loyaltyAccount.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ balance: { decrement: 20 } }) }),
    )
  })
})

describe('LoyaltyService.getHistory', () => {
  it('returns empty history when account does not exist', async () => {
    mockPrisma.loyaltyAccount.findUnique.mockResolvedValue(null)
    const svc = await buildService()
    const res = await svc.getHistory('user-1')
    expect(res.transactions).toHaveLength(0)
    expect(res.total).toBe(0)
    expect(res.balance).toBe(0)
  })

  it('returns transactions with balance when account exists', async () => {
    mockPrisma.loyaltyAccount.findUnique.mockResolvedValue({ id: 'acc-1' })
    const now = new Date()
    mockPrisma.loyaltyTransaction.count.mockResolvedValue(1)
    mockPrisma.loyaltyTransaction.findMany.mockResolvedValue([
      { id: 'tx-1', type: 'earned', amount: 3, orderId: 'order-1', note: 'كسبت 3', createdAt: now },
    ])
    // Third call in Promise.all: balance lookup on account
    mockPrisma.loyaltyAccount.findUnique
      .mockResolvedValueOnce({ id: 'acc-1' })       // first call (account id)
      .mockResolvedValueOnce({ balance: 3 })          // second call (balance)

    const svc = await buildService()
    const res = await svc.getHistory('user-1')
    expect(res.transactions).toHaveLength(1)
    expect(res.transactions[0].type).toBe('earned')
    expect(res.balance).toBe(3)
    expect(res.total).toBe(1)
  })
})
