/**
 * CashoutProcessor Unit Tests — Story 6.4: Instant Cashout to Vodafone Cash
 *
 * Tests: Paymob success, Paymob failure, balance restore on final failure, retry behavior.
 */
import { Test, TestingModule } from '@nestjs/testing'
import { CashoutProcessor, CashoutJobData } from '../cashout.processor'
import { PrismaService } from '../../../prisma/prisma.service'
import { PaymobService } from '../../payments/paymob.service'
import type { Job } from 'bullmq'

// Sentry is mocked globally to suppress real network calls
jest.mock('@sentry/node', () => ({ captureException: jest.fn() }))

const CASHOUT_ID = 'cashout-uuid-1'
const DRIVER_ID = 'driver-uuid-1'

function buildJob(data: CashoutJobData, attempt = 0, attempts = 3): Job<CashoutJobData> {
  return {
    data,
    attemptsMade: attempt,
    opts: { attempts },
  } as unknown as Job<CashoutJobData>
}

describe('CashoutProcessor (Story 6.4)', () => {
  let processor: CashoutProcessor
  let prisma: jest.Mocked<PrismaService>
  let paymobService: jest.Mocked<PaymobService>

  const jobData: CashoutJobData = {
    cashoutId: CASHOUT_ID,
    driverId: DRIVER_ID,
    amountEGP: 100,
    vodafoneCashPhone: '01012345678',
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CashoutProcessor,
        {
          provide: PrismaService,
          useValue: {
            driverCashout: {
              update: jest.fn(),
            },
            driver: {
              update: jest.fn(),
            },
            $transaction: jest.fn(),
          },
        },
        {
          provide: PaymobService,
          useValue: {
            authenticate: jest.fn(),
            registerOrder: jest.fn(),
            requestPaymentKey: jest.fn(),
            initiateWalletPayment: jest.fn(),
            getIntegrationId: jest.fn().mockReturnValue('vodafone-intg-id'),
          },
        },
      ],
    }).compile()

    processor = module.get(CashoutProcessor)
    prisma = module.get(PrismaService) as jest.Mocked<PrismaService>
    paymobService = module.get(PaymobService) as jest.Mocked<PaymobService>
  })

  it('marks cashout as success when Paymob confirms transfer', async () => {
    ;(paymobService.authenticate as jest.Mock).mockResolvedValue('auth-tok')
    ;(paymobService.registerOrder as jest.Mock).mockResolvedValue(42)
    ;(paymobService.requestPaymentKey as jest.Mock).mockResolvedValue('pay-key')
    ;(paymobService.initiateWalletPayment as jest.Mock).mockResolvedValue('redirect-url')
    ;(prisma.driverCashout.update as jest.Mock).mockResolvedValue({})

    await processor.process(buildJob(jobData))

    expect(prisma.driverCashout.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: CASHOUT_ID },
        data: expect.objectContaining({ status: 'success', paymobReferenceId: '42' }),
      }),
    )
    // Balance should NOT be restored on success
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('re-throws error without restoring balance on non-final attempt', async () => {
    ;(paymobService.authenticate as jest.Mock).mockRejectedValue(new Error('Paymob timeout'))
    ;(prisma.driverCashout.update as jest.Mock).mockResolvedValue({})

    await expect(processor.process(buildJob(jobData, 0, 3))).rejects.toThrow('Paymob timeout')

    // Balance should NOT be restored yet — still has retries left
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it('restores driver balance and marks failed on final attempt', async () => {
    ;(paymobService.authenticate as jest.Mock).mockRejectedValue(new Error('Paymob 500'))
    ;(prisma.driverCashout.update as jest.Mock).mockResolvedValue({})
    ;(prisma.$transaction as jest.Mock).mockResolvedValue([{}, {}])

    // attemptsMade = 2, attempts = 3 → this is the final attempt (index 2 of 0,1,2)
    await expect(processor.process(buildJob(jobData, 2, 3))).rejects.toThrow('Paymob 500')

    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.anything(), // driverCashout.update (status: 'failed')
        expect.anything(), // driver.update (balance increment)
      ]),
    )
  })

  it('marks cashout as processing before calling Paymob', async () => {
    ;(paymobService.authenticate as jest.Mock).mockResolvedValue('auth-tok')
    ;(paymobService.registerOrder as jest.Mock).mockResolvedValue(99)
    ;(paymobService.requestPaymentKey as jest.Mock).mockResolvedValue('pay-key')
    ;(paymobService.initiateWalletPayment as jest.Mock).mockResolvedValue('redirect')
    ;(prisma.driverCashout.update as jest.Mock).mockResolvedValue({})

    await processor.process(buildJob(jobData))

    // First call = processing; second call = success
    const firstCall = (prisma.driverCashout.update as jest.Mock).mock.calls[0]
    expect(firstCall[0]).toMatchObject({ data: { status: 'processing' } })
  })
})
