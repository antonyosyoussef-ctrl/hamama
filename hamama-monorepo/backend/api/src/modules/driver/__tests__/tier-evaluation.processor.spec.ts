/**
 * TierEvaluationProcessor Unit Tests — Story 6.7: VIP Driver Tier & Progression Screen
 *
 * Tests:
 *  - AC4: nightly job upgrades eligible star drivers to VIP and sends push notification
 *  - AC4: nightly job skips star drivers that do not meet VIP criteria
 *  - AC5: nightly job calls evaluateVipRetention for each VIP driver
 *  - Error resilience: one driver error does not abort processing of remaining drivers
 *  - TierEvaluationScheduler: adds repeatable job on application bootstrap
 */
import { Test, TestingModule } from '@nestjs/testing'
import { TierEvaluationProcessor, TierEvaluationScheduler, TIER_EVAL_QUEUE } from '../tier-evaluation.processor'
import { PrismaService } from '../../../prisma/prisma.service'
import { DriverTierService } from '../driver-tier.service'
import { FcmService } from '../../fcm/fcm.service'
import { getQueueToken } from '@nestjs/bullmq'
import type { Job } from 'bullmq'

const STAR_DRIVER_ID = 'star-driver-uuid'
const VIP_DRIVER_ID = 'vip-driver-uuid'
const THREE_MONTHS_AGO = new Date(Date.now() - 100 * 24 * 60 * 60 * 1000)

const makeJob = () => ({} as Job)

describe('TierEvaluationProcessor (Story 6.7)', () => {
  let processor: TierEvaluationProcessor
  let prisma: jest.Mocked<PrismaService>
  let driverTierService: jest.Mocked<DriverTierService>
  let fcmService: jest.Mocked<FcmService>

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TierEvaluationProcessor,
        {
          provide: PrismaService,
          useValue: {
            driver: { findMany: jest.fn() },
          },
        },
        {
          provide: DriverTierService,
          useValue: {
            meetsVipCriteria: jest.fn(),
            upgradeToVip: jest.fn(),
            evaluateVipRetention: jest.fn(),
          },
        },
        {
          provide: FcmService,
          useValue: {
            sendToToken: jest.fn().mockResolvedValue(true),
          },
        },
      ],
    }).compile()

    processor = module.get(TierEvaluationProcessor)
    prisma = module.get(PrismaService) as jest.Mocked<PrismaService>
    driverTierService = module.get(DriverTierService) as jest.Mocked<DriverTierService>
    fcmService = module.get(FcmService) as jest.Mocked<FcmService>
  })

  // ── Star → VIP upgrade (AC4) ─────────────────────────────────────────────

  it('upgrades eligible star driver to VIP and sends push notification', async () => {
    const starDriver = {
      id: STAR_DRIVER_ID,
      createdAt: THREE_MONTHS_AGO,
      user: { fcmToken: 'token-star-123' },
    }
    // First call returns star driver batch; second call ends pagination
    ;(prisma.driver.findMany as jest.Mock)
      .mockResolvedValueOnce([starDriver]) // star drivers batch
      .mockResolvedValueOnce([])           // star drivers: end of pagination
      .mockResolvedValueOnce([])           // vip drivers: empty

    ;(driverTierService.meetsVipCriteria as jest.Mock).mockResolvedValue(true)
    ;(driverTierService.upgradeToVip as jest.Mock).mockResolvedValue(undefined)

    await processor.process(makeJob())

    expect(driverTierService.upgradeToVip).toHaveBeenCalledWith(STAR_DRIVER_ID, null)
    expect(fcmService.sendToToken).toHaveBeenCalledWith(
      'token-star-123',
      expect.stringContaining('VIP'),
      expect.any(String),
      expect.objectContaining({ type: 'vip_upgrade' }),
    )
  })

  it('does not upgrade star driver when VIP criteria not met', async () => {
    const starDriver = {
      id: STAR_DRIVER_ID,
      createdAt: THREE_MONTHS_AGO,
      user: { fcmToken: 'token-star-123' },
    }
    ;(prisma.driver.findMany as jest.Mock)
      .mockResolvedValueOnce([starDriver])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])

    ;(driverTierService.meetsVipCriteria as jest.Mock).mockResolvedValue(false)

    await processor.process(makeJob())

    expect(driverTierService.upgradeToVip).not.toHaveBeenCalled()
    expect(fcmService.sendToToken).not.toHaveBeenCalled()
  })

  // ── VIP retention (AC5) ──────────────────────────────────────────────────

  it('calls evaluateVipRetention for each VIP driver', async () => {
    const vipDriver = {
      id: VIP_DRIVER_ID,
      createdAt: THREE_MONTHS_AGO,
      user: { fcmToken: 'token-vip-456' },
    }
    ;(prisma.driver.findMany as jest.Mock)
      .mockResolvedValueOnce([])       // no star drivers
      .mockResolvedValueOnce([vipDriver])
      .mockResolvedValueOnce([])

    ;(driverTierService.evaluateVipRetention as jest.Mock).mockResolvedValue(undefined)

    await processor.process(makeJob())

    expect(driverTierService.evaluateVipRetention).toHaveBeenCalledWith(
      VIP_DRIVER_ID,
      vipDriver.createdAt,
      'token-vip-456',
    )
  })

  // ── Error resilience ─────────────────────────────────────────────────────

  it('continues processing remaining drivers when one throws', async () => {
    const driverA = { id: 'driver-a', createdAt: THREE_MONTHS_AGO, user: { fcmToken: null } }
    const driverB = { id: 'driver-b', createdAt: THREE_MONTHS_AGO, user: { fcmToken: null } }
    ;(prisma.driver.findMany as jest.Mock)
      .mockResolvedValueOnce([driverA, driverB])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])

    ;(driverTierService.meetsVipCriteria as jest.Mock)
      .mockRejectedValueOnce(new Error('DB error on driver A'))
      .mockResolvedValueOnce(false)

    await expect(processor.process(makeJob())).resolves.toBeUndefined()

    // Driver B should still be evaluated despite A's error
    expect(driverTierService.meetsVipCriteria).toHaveBeenCalledTimes(2)
  })
})

describe('TierEvaluationScheduler (Story 6.7)', () => {
  it('registers repeatable cron job on application bootstrap', async () => {
    const mockQueue = {
      add: jest.fn().mockResolvedValue({}),
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TierEvaluationScheduler,
        {
          provide: getQueueToken(TIER_EVAL_QUEUE),
          useValue: mockQueue,
        },
      ],
    }).compile()

    const scheduler = module.get(TierEvaluationScheduler)
    await scheduler.onApplicationBootstrap()

    expect(mockQueue.add).toHaveBeenCalledWith(
      'nightly-tier-evaluation',
      {},
      expect.objectContaining({
        repeat: expect.objectContaining({ pattern: '0 0 * * *' }),
        jobId: 'nightly-tier-evaluation',
      }),
    )
  })
})
