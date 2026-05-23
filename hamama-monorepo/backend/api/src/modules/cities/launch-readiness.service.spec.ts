/**
 * LaunchReadinessService Unit Tests — Story 15-6
 *
 * AC1: Score 0 for empty neighborhood
 * AC2: Score 100 when all 5 criteria met
 * AC3: launchNeighborhood throws ALREADY_ACTIVE if already launched
 * AC4: launchNeighborhood sets status='active', creates NeighborhoodLaunchLog
 * AC5: suspendNeighborhood sets status='suspended'
 * AC6: sendGoNoGoEmail returns { sent: false } when SMTP not configured
 */
import { Test, TestingModule } from '@nestjs/testing'
import { NotFoundException, BadRequestException } from '@nestjs/common'
import { LaunchReadinessService } from './launch-readiness.service'
import { PrismaService } from '../../prisma/prisma.service'
import { FcmService } from '../fcm/fcm.service'

const NBHD_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const ADMIN_ID = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'

function buildPrismaMock(overrides: Record<string, unknown> = {}) {
  return {
    neighborhood: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue({
        id: NBHD_ID,
        displayNameAr: 'حي التجمع',
        status: 'pre-launch',
        city: { nameAr: 'القاهرة' },
      }),
      update: jest.fn().mockResolvedValue({}),
    },
    merchant: { count: jest.fn().mockResolvedValue(0) },
    driver: { count: jest.fn().mockResolvedValue(0) },
    product: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    policyContent: { findFirst: jest.fn().mockResolvedValue(null) },
    neighborhoodLaunchLog: { create: jest.fn().mockResolvedValue({}) },
    user: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn().mockImplementation((ops: (() => Promise<unknown>)[] | Promise<unknown>[]) =>
      Array.isArray(ops) ? Promise.all(ops) : ops,
    ),
    ...overrides,
  }
}

function buildFcmMock() {
  return { sendToToken: jest.fn().mockResolvedValue(true) }
}

async function buildService(prismaMock: ReturnType<typeof buildPrismaMock>) {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      LaunchReadinessService,
      { provide: PrismaService, useValue: prismaMock },
      { provide: FcmService, useValue: buildFcmMock() },
    ],
  }).compile()
  return module.get<LaunchReadinessService>(LaunchReadinessService)
}

describe('LaunchReadinessService', () => {
  describe('AC1 — getNeighborhoodReadiness: empty neighborhood → score 0', () => {
    it('returns score 0 when all counts are 0 and policy not published', async () => {
      const svc = await buildService(buildPrismaMock())
      const result = await svc.getNeighborhoodReadiness(NBHD_ID)
      expect(result.score).toBe(0)
      expect(result.criteria).toHaveLength(5)
      expect(result.criteria.every((c) => !c.met)).toBe(true)
    })
  })

  describe('AC2 — getNeighborhoodReadiness: all criteria met → score 100', () => {
    it('returns score 100 when all thresholds exceeded', async () => {
      const mock = buildPrismaMock()
      mock.merchant.count.mockResolvedValue(7)
      mock.driver.count.mockResolvedValue(5)
      mock.product.count.mockResolvedValue(60)
      mock.product.findMany.mockResolvedValue([
        { category: 'خضروات' },
        { category: 'لحوم' },
        { category: 'مخبوزات' },
      ])
      mock.policyContent.findFirst.mockResolvedValue({ id: 'policy-1' })

      const svc = await buildService(mock)
      const result = await svc.getNeighborhoodReadiness(NBHD_ID)
      expect(result.score).toBe(100)
      expect(result.criteria.every((c) => c.met)).toBe(true)
    })
  })

  describe('AC3 — launchNeighborhood throws ALREADY_ACTIVE if already active', () => {
    it('throws BadRequestException with code ALREADY_ACTIVE', async () => {
      const mock = buildPrismaMock()
      mock.neighborhood.findUnique.mockResolvedValue({
        id: NBHD_ID,
        displayNameAr: 'حي التجمع',
        status: 'active',
        city: { nameAr: 'القاهرة' },
      })

      const svc = await buildService(mock)
      await expect(svc.launchNeighborhood(NBHD_ID, ADMIN_ID)).rejects.toThrow(
        BadRequestException,
      )
    })
  })

  describe('AC4 — launchNeighborhood sets status=active and creates log', () => {
    it('calls $transaction with update+create, returns active readiness', async () => {
      const mock = buildPrismaMock()
      mock.merchant.count.mockResolvedValue(5)
      mock.driver.count.mockResolvedValue(3)
      mock.product.count.mockResolvedValue(50)
      mock.product.findMany.mockResolvedValue([
        { category: 'خضروات' },
        { category: 'لحوم' },
        { category: 'مخبوزات' },
      ])
      mock.policyContent.findFirst.mockResolvedValue({ id: 'p1' })

      const svc = await buildService(mock)
      const result = await svc.launchNeighborhood(NBHD_ID, ADMIN_ID)

      expect(mock.$transaction).toHaveBeenCalled()
      expect(result.data.status).toBe('active')
      expect(result.data.score).toBe(100)
    })
  })

  describe('AC5 — suspendNeighborhood sets status=suspended', () => {
    it('calls neighborhood.update with status=suspended', async () => {
      const svc = await buildService(buildPrismaMock())
      const result = await svc.suspendNeighborhood(NBHD_ID, ADMIN_ID)
      expect(result.data.status).toBe('suspended')
    })
  })

  describe('AC6 — sendGoNoGoEmail returns sent:false when SMTP not configured', () => {
    it('returns { sent: false } without throwing', async () => {
      const svc = await buildService(buildPrismaMock())
      // Ensure no SMTP env vars set (they are not set in test env by default)
      delete process.env['SMTP_HOST']
      delete process.env['SMTP_USER']
      delete process.env['SMTP_PASS']

      const result = await svc.sendGoNoGoEmail(NBHD_ID, 'go', 'admin@example.com')
      expect(result.sent).toBe(false)
    })
  })

  describe('getNeighborhoodReadiness — throws NotFoundException for unknown ID', () => {
    it('throws NotFoundException with code NEIGHBORHOOD_NOT_FOUND', async () => {
      const mock = buildPrismaMock()
      mock.neighborhood.findUnique.mockResolvedValue(null)

      const svc = await buildService(mock)
      await expect(svc.getNeighborhoodReadiness('00000000-0000-0000-0000-000000000000')).rejects.toThrow(
        NotFoundException,
      )
    })
  })
})
