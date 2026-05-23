/**
 * DriverService Unit Tests — Story 6.4: Instant Cashout to Vodafone Cash
 *
 * Tests: wallet balance, cashout validation, idempotency, balance debit, queue dispatch.
 */
import { Test, TestingModule } from '@nestjs/testing'
import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common'
import { getQueueToken } from '@nestjs/bullmq'
import { DriverService, CASHOUT_QUEUE } from '../driver.service'
import { DriverTierService } from '../driver-tier.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { StorageService } from '../../storage/storage.service'

const DRIVER_ID = 'driver-uuid-1'
const USER_ID = 'user-uuid-1'
const IDEMPOTENCY_KEY = 'idem-key-001'

const mockVerifiedDriver = {
  id: DRIVER_ID,
  userId: USER_ID,
  isVerified: true,
  vodafoneCashPhone: '01012345678',
  walletBalanceEGP: 150.0,
}

describe('DriverService — cashout (Story 6.4)', () => {
  let service: DriverService
  let prisma: jest.Mocked<PrismaService>
  let cashoutQueue: { add: jest.Mock }

  beforeAll(() => {
    // Ensure queue is not skipped during tests
    delete process.env['LOCAL_DISABLE_QUEUES']
  })

  beforeEach(async () => {
    cashoutQueue = { add: jest.fn().mockResolvedValue({ id: 'job-1' }) }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DriverService,
        {
          provide: PrismaService,
          useValue: {
            driver: {
              findUnique: jest.fn(),
              update: jest.fn(),
            },
            driverCashout: {
              findUnique: jest.fn(),
              findFirst: jest.fn(),
              create: jest.fn(),
              update: jest.fn(),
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
          useValue: cashoutQueue,
        },
      ],
    }).compile()

    service = module.get(DriverService)
    prisma = module.get(PrismaService) as jest.Mocked<PrismaService>
  })

  // ─── getWalletBalance ──────────────────────────────────────────────────────

  describe('getWalletBalance', () => {
    it('returns masked phone and balance for a verified driver', async () => {
      (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockVerifiedDriver)

      const result = await service.getWalletBalance(USER_ID)

      expect(result.balanceEGP).toBe(150)
      expect(result.vodafoneCashPhone).toBe('010****5678')
    })

    it('returns null phone when driver has no Vodafone Cash phone set', async () => {
      (prisma.driver.findUnique as jest.Mock).mockResolvedValue({
        ...mockVerifiedDriver,
        vodafoneCashPhone: null,
      })

      const result = await service.getWalletBalance(USER_ID)

      expect(result.vodafoneCashPhone).toBeNull()
    })

    it('throws BadRequestException when driver does not exist', async () => {
      (prisma.driver.findUnique as jest.Mock).mockResolvedValue(null)

      await expect(service.getWalletBalance(USER_ID)).rejects.toThrow(BadRequestException)
    })
  })

  // ─── requestCashout ────────────────────────────────────────────────────────

  describe('requestCashout', () => {
    it('creates cashout record, debits balance, and enqueues job on valid request', async () => {
      (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockVerifiedDriver)
      ;(prisma.driverCashout.findUnique as jest.Mock).mockResolvedValue(null)
      ;(prisma.driverCashout.findFirst as jest.Mock).mockResolvedValue(null)

      const mockCashout = { id: 'cashout-1', amountEGP: 150, status: 'pending', paymobReferenceId: null }
      ;(prisma.$transaction as jest.Mock).mockResolvedValue([mockCashout, {}])

      const result = await service.requestCashout(USER_ID, IDEMPOTENCY_KEY)

      expect(result.status).toBe('pending')
      expect(result.amountEGP).toBe(150)
      expect(result.vodafoneCashPhone).toBe('010****5678')
      expect(result.paymobReferenceId).toBeNull()
      expect(cashoutQueue.add).toHaveBeenCalledWith(
        'process-cashout',
        expect.objectContaining({ cashoutId: 'cashout-1', driverId: DRIVER_ID }),
        expect.objectContaining({ attempts: 3 }),
      )
    })

    it('returns existing cashout record for duplicate idempotency key (no double-spend)', async () => {
      (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockVerifiedDriver)
      const existingCashout = {
        id: 'cashout-existing',
        amountEGP: 150,
        status: 'success',
        paymobReferenceId: 'paymob-ref-999',
      }
      ;(prisma.driverCashout.findUnique as jest.Mock).mockResolvedValue(existingCashout)

      const result = await service.requestCashout(USER_ID, IDEMPOTENCY_KEY)

      expect(result.cashoutId).toBe('cashout-existing')
      expect(result.status).toBe('success')
      expect(cashoutQueue.add).not.toHaveBeenCalled()
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it('throws BadRequestException when driver is not verified', async () => {
      (prisma.driver.findUnique as jest.Mock).mockResolvedValue({
        ...mockVerifiedDriver,
        isVerified: false,
      })

      await expect(service.requestCashout(USER_ID, IDEMPOTENCY_KEY)).rejects.toThrow(
        BadRequestException,
      )
    })

    it('throws BadRequestException when driver has no Vodafone Cash phone', async () => {
      (prisma.driver.findUnique as jest.Mock).mockResolvedValue({
        ...mockVerifiedDriver,
        vodafoneCashPhone: null,
      })

      await expect(service.requestCashout(USER_ID, IDEMPOTENCY_KEY)).rejects.toThrow(
        BadRequestException,
      )
    })

    it('throws BadRequestException when balance is zero', async () => {
      (prisma.driver.findUnique as jest.Mock).mockResolvedValue({
        ...mockVerifiedDriver,
        walletBalanceEGP: 0,
      })

      await expect(service.requestCashout(USER_ID, IDEMPOTENCY_KEY)).rejects.toThrow(
        BadRequestException,
      )
    })

    it('throws ConflictException when another cashout is already in-flight', async () => {
      (prisma.driver.findUnique as jest.Mock).mockResolvedValue(mockVerifiedDriver)
      ;(prisma.driverCashout.findUnique as jest.Mock).mockResolvedValue(null)
      ;(prisma.driverCashout.findFirst as jest.Mock).mockResolvedValue({ id: 'in-flight', status: 'processing' })

      await expect(service.requestCashout(USER_ID, IDEMPOTENCY_KEY)).rejects.toThrow(
        ConflictException,
      )
    })

    it('throws BadRequestException when driver does not exist', async () => {
      (prisma.driver.findUnique as jest.Mock).mockResolvedValue(null)

      await expect(service.requestCashout(USER_ID, IDEMPOTENCY_KEY)).rejects.toThrow(
        BadRequestException,
      )
    })
  })
})
