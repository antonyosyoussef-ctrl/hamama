/**
 * LiveStreamService Unit Tests — Story 14-3: Live Kitchen Streaming
 *
 * Tests:
 * - startStream: creates session + returns Agora token and channel
 * - endStream: sets status='ended' + endedAt; cleans Redis key
 * - endStream: throws NotFoundException when session not found
 * - endStream: throws ForbiddenException when session belongs to different merchant
 * - joinStream: increments Redis viewer count + returns viewer token
 * - joinStream: throws NotFoundException when stream not live
 * - leaveStream: decrements Redis viewer count
 * - leaveStream: caps at zero (no negative counts)
 * - getNeighborhoodStreams: returns only live sessions with viewer count from Redis
 * - syncViewerCounts: updates peakViewers when Redis count exceeds DB value
 */
import { Test, TestingModule } from '@nestjs/testing'
import { LiveStreamService, generateAgoraRtcToken } from '../live-stream.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { RedisService } from '../../redis/redis.service'
import { NotFoundException, ForbiddenException } from '@nestjs/common'

jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => undefined,
  ScheduleModule: { forFeature: jest.fn(), forRoot: jest.fn() },
}))

const MERCHANT_USER_ID = 'user-merchant-1'
const MERCHANT_ID = 'merchant-uuid-1'
const NEIGHBORHOOD_ID = 'nb-uuid-1'
const STREAM_ID = 'stream-uuid-1'
const AGORA_CHANNEL = `hamama-stream-${STREAM_ID}`

function makeMerchant(overrides = {}) {
  return {
    id: MERCHANT_ID,
    neighborhoodId: NEIGHBORHOOD_ID,
    isActive: true,
    ...overrides,
  }
}

function makeSession(overrides = {}) {
  return {
    id: STREAM_ID,
    merchantId: MERCHANT_ID,
    neighborhoodId: NEIGHBORHOOD_ID,
    status: 'live',
    startedAt: new Date('2026-05-07T10:00:00Z'),
    endedAt: null,
    peakViewers: 0,
    totalOrdersDuringStream: 0,
    saveRecording: false,
    agoraChannelId: AGORA_CHANNEL,
    createdAt: new Date(),
    ...overrides,
  }
}

describe('LiveStreamService', () => {
  let service: LiveStreamService
  let prisma: jest.Mocked<PrismaService>
  let redis: jest.Mocked<RedisService>

  beforeEach(async () => {
    const mockPrisma = {
      merchant: {
        findFirstOrThrow: jest.fn(),
        findFirst: jest.fn(),
      },
      liveStreamSession: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    }

    const mockRedis = {
      set: jest.fn(),
      get: jest.fn(),
      del: jest.fn(),
      incr: jest.fn(),
      decr: jest.fn(),
      expire: jest.fn(),
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LiveStreamService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: RedisService, useValue: mockRedis },
      ],
    }).compile()

    service = module.get(LiveStreamService)
    prisma = module.get(PrismaService) as jest.Mocked<PrismaService>
    redis = module.get(RedisService) as jest.Mocked<RedisService>
  })

  // ─── generateAgoraRtcToken utility ────────────────────────────────────────

  describe('generateAgoraRtcToken', () => {
    it('returns stub token when env vars are unset', () => {
      const token = generateAgoraRtcToken('test-channel', 0, 'publisher')
      expect(token).toContain('stub')
      expect(token).toContain('test-channel')
    })
  })

  // ─── startStream ───────────────────────────────────────────────────────────

  describe('startStream', () => {
    it('creates LiveStreamSession and returns stream response', async () => {
      jest.spyOn(prisma.merchant, 'findFirstOrThrow').mockResolvedValue(makeMerchant() as never)
      jest.spyOn(prisma.liveStreamSession, 'create').mockResolvedValue(makeSession() as never)
      jest.spyOn(redis, 'set').mockResolvedValue()

      const result = await service.startStream(MERCHANT_USER_ID)

      expect(prisma.liveStreamSession.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            merchantId: MERCHANT_ID,
            neighborhoodId: NEIGHBORHOOD_ID,
            status: 'live',
          }),
        }),
      )
      expect(result.streamId).toBeTruthy()
      expect(result.agoraChannelId).toContain('hamama-stream-')
      expect(result.agoraToken).toBeTruthy()
      expect(result.appId).toBeTruthy()
    })
  })

  // ─── endStream ─────────────────────────────────────────────────────────────

  describe('endStream', () => {
    it('sets status to ended and clears Redis key', async () => {
      jest.spyOn(prisma.merchant, 'findFirstOrThrow').mockResolvedValue(makeMerchant() as never)
      jest.spyOn(prisma.liveStreamSession, 'findUnique').mockResolvedValue(makeSession() as never)
      jest.spyOn(redis, 'get').mockResolvedValue('5')
      jest.spyOn(prisma.liveStreamSession, 'update').mockResolvedValue(makeSession({ status: 'ended' }) as never)
      jest.spyOn(redis, 'del').mockResolvedValue()

      await service.endStream(STREAM_ID, MERCHANT_USER_ID)

      expect(prisma.liveStreamSession.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: STREAM_ID },
          data: expect.objectContaining({
            status: 'ended',
            endedAt: expect.any(Date),
            peakViewers: 5,
          }),
        }),
      )
      expect(redis.del).toHaveBeenCalledWith(`stream:${STREAM_ID}:viewers`)
    })

    it('throws NotFoundException when session not found', async () => {
      jest.spyOn(prisma.merchant, 'findFirstOrThrow').mockResolvedValue(makeMerchant() as never)
      jest.spyOn(prisma.liveStreamSession, 'findUnique').mockResolvedValue(null)

      await expect(service.endStream(STREAM_ID, MERCHANT_USER_ID)).rejects.toThrow(
        NotFoundException,
      )
    })

    it('throws ForbiddenException when session belongs to another merchant', async () => {
      jest.spyOn(prisma.merchant, 'findFirstOrThrow').mockResolvedValue(
        makeMerchant({ id: 'other-merchant-id' }) as never,
      )
      jest.spyOn(prisma.liveStreamSession, 'findUnique').mockResolvedValue(makeSession() as never)

      await expect(service.endStream(STREAM_ID, MERCHANT_USER_ID)).rejects.toThrow(
        ForbiddenException,
      )
    })
  })

  // ─── joinStream ────────────────────────────────────────────────────────────

  describe('joinStream', () => {
    it('increments Redis viewer count and returns viewer token', async () => {
      jest.spyOn(prisma.liveStreamSession, 'findUnique').mockResolvedValue(makeSession() as never)
      jest.spyOn(redis, 'incr').mockResolvedValue(3)
      jest.spyOn(redis, 'expire').mockResolvedValue()

      const result = await service.joinStream(STREAM_ID)

      expect(redis.incr).toHaveBeenCalledWith(`stream:${STREAM_ID}:viewers`)
      expect(result.viewerCount).toBe(3)
      expect(result.agoraChannelId).toBe(AGORA_CHANNEL)
      expect(result.agoraToken).toBeTruthy()
    })

    it('throws NotFoundException when stream is not live', async () => {
      jest.spyOn(prisma.liveStreamSession, 'findUnique').mockResolvedValue(
        makeSession({ status: 'ended' }) as never,
      )

      await expect(service.joinStream(STREAM_ID)).rejects.toThrow(NotFoundException)
    })

    it('throws NotFoundException when stream session not found', async () => {
      jest.spyOn(prisma.liveStreamSession, 'findUnique').mockResolvedValue(null)

      await expect(service.joinStream(STREAM_ID)).rejects.toThrow(NotFoundException)
    })
  })

  // ─── leaveStream ───────────────────────────────────────────────────────────

  describe('leaveStream', () => {
    it('decrements Redis viewer count', async () => {
      jest.spyOn(redis, 'decr').mockResolvedValue(2)

      await service.leaveStream(STREAM_ID)

      expect(redis.decr).toHaveBeenCalledWith(`stream:${STREAM_ID}:viewers`)
    })

    it('resets to zero when count goes negative (network race)', async () => {
      jest.spyOn(redis, 'decr').mockResolvedValue(-1)
      jest.spyOn(redis, 'set').mockResolvedValue()

      await service.leaveStream(STREAM_ID)

      expect(redis.set).toHaveBeenCalledWith(`stream:${STREAM_ID}:viewers`, '0', 7200)
    })
  })

  // ─── getNeighborhoodStreams ─────────────────────────────────────────────────

  describe('getNeighborhoodStreams', () => {
    it('returns only live sessions with Redis viewer count', async () => {
      const liveSession = {
        ...makeSession(),
        merchant: { id: MERCHANT_ID, name: 'مطبخ الأم' },
      }
      jest.spyOn(prisma.liveStreamSession, 'findMany').mockResolvedValue([liveSession] as never)
      jest.spyOn(redis, 'get').mockResolvedValue('7')

      const result = await service.getNeighborhoodStreams(NEIGHBORHOOD_ID)

      expect(prisma.liveStreamSession.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { neighborhoodId: NEIGHBORHOOD_ID, status: 'live' },
        }),
      )
      expect(result.streams).toHaveLength(1)
      expect(result.streams[0]?.viewerCount).toBe(7)
      expect(result.streams[0]?.merchantName).toBe('مطبخ الأم')
    })

    it('returns empty array when no active streams', async () => {
      jest.spyOn(prisma.liveStreamSession, 'findMany').mockResolvedValue([])

      const result = await service.getNeighborhoodStreams(NEIGHBORHOOD_ID)

      expect(result.streams).toHaveLength(0)
    })
  })

  // ─── syncViewerCounts (cron) ───────────────────────────────────────────────

  describe('syncViewerCounts', () => {
    it('updates peakViewers when Redis count exceeds DB value', async () => {
      const liveSessions = [
        { id: STREAM_ID, peakViewers: 3 },
      ]
      jest.spyOn(prisma.liveStreamSession, 'findMany').mockResolvedValue(liveSessions as never)
      jest.spyOn(redis, 'get').mockResolvedValue('10')
      jest.spyOn(prisma.liveStreamSession, 'update').mockResolvedValue(makeSession() as never)

      await service.syncViewerCounts()

      expect(prisma.liveStreamSession.update).toHaveBeenCalledWith({
        where: { id: STREAM_ID },
        data: { peakViewers: 10 },
      })
    })

    it('does not update when Redis count is less than or equal to DB peakViewers', async () => {
      jest.spyOn(prisma.liveStreamSession, 'findMany').mockResolvedValue([
        { id: STREAM_ID, peakViewers: 15 },
      ] as never)
      jest.spyOn(redis, 'get').mockResolvedValue('10')
      jest.spyOn(prisma.liveStreamSession, 'update').mockResolvedValue(makeSession() as never)

      await service.syncViewerCounts()

      expect(prisma.liveStreamSession.update).not.toHaveBeenCalled()
    })
  })
})
