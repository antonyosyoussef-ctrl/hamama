/**
 * LiveStreamService — Story 14-3: Live Kitchen Streaming
 *
 * Manages live stream lifecycle:
 *   - start: create LiveStreamSession, generate Agora RTC token for publisher
 *   - end: set status → 'ended', record endedAt
 *   - join/leave: Redis INCR/DECR for real-time viewer count
 *   - discover: list active streams in a neighborhood (with Redis viewer count)
 *   - history: merchant's past broadcasts
 *   - cron (every 10s): sync Redis viewer count → peakViewers in DB
 *
 * Architecture guardrails:
 *   - AGORA_APP_CERTIFICATE is NEVER sent to client; token is generated server-side.
 *   - Viewer tokens expire in 1 hour; client re-calls POST /stream/:id/join to renew.
 *   - totalOrdersDuringStream is incremented fire-and-forget from OrdersService.createOrder().
 *   - Stream discovery uses REST polling (Socket.IO gateway is a stub — see OrdersGateway).
 */
import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common'
import { Cron } from '@nestjs/schedule'
import { PrismaService } from '../../prisma/prisma.service'
import { RedisService } from '../redis/redis.service'
import { randomUUID } from 'crypto'
import type {
  StartStreamResponse,
  JoinStreamResponse,
  NeighborhoodStreamsResponse,
  MerchantStreamHistoryResponse,
  LiveStreamThumbnail,
  StreamHistoryItem,
} from '@hamama/shared-types'

/** Redis key for viewer count (TTL: 2h) */
const viewerKey = (streamId: string) => `stream:${streamId}:viewers`
/** TTL for viewer count key (2 hours) */
const VIEWER_TTL = 7200

/**
 * Generate an Agora RTC token for publisher or subscriber role.
 * Uses the `agora-token` npm package when available.
 * Falls back to a stub token in dev/test environments when env vars are unset.
 *
 * SECURITY: AGORA_APP_CERTIFICATE is only used server-side; never returned to client.
 */
export function generateAgoraRtcToken(
  channelId: string,
  uid: number,
  role: 'publisher' | 'subscriber',
): string {
  const appId = process.env['AGORA_APP_ID'] ?? ''
  const certificate = process.env['AGORA_APP_CERTIFICATE'] ?? ''

  if (!appId || !certificate) {
    // Dev/test stub — not for production
    return `stub-${role}-${channelId}-${uid}`
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const agoraToken = require('agora-token') as {
      RtcTokenBuilder: {
        buildTokenWithUid: (
          appId: string,
          certificate: string,
          channel: string,
          uid: number,
          role: number,
          privilegeExpireTs: number,
          joinChannelPrivilegeExpireTs: number,
        ) => string
      }
      RtcRole: { PUBLISHER: number; SUBSCRIBER: number }
    }
    const expireTs = Math.floor(Date.now() / 1000) + 3600 // 1 hour
    const agoraRole = role === 'publisher' ? agoraToken.RtcRole.PUBLISHER : agoraToken.RtcRole.SUBSCRIBER
    return agoraToken.RtcTokenBuilder.buildTokenWithUid(
      appId,
      certificate,
      channelId,
      uid,
      agoraRole,
      expireTs,
      expireTs,
    )
  } catch {
    // agora-token not installed (run: pnpm add agora-token --filter @hamama/backend-api)
    return `stub-${role}-${channelId}-${uid}`
  }
}

@Injectable()
export class LiveStreamService {
  private readonly logger = new Logger(LiveStreamService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  // ─── POST /merchant/stream/start ─────────────────────────────────────────────

  /**
   * AC1: Start a live stream for the authenticated merchant.
   * Creates a LiveStreamSession with status='live', generates publisher Agora token.
   */
  async startStream(merchantUserId: string): Promise<StartStreamResponse> {
    // Resolve merchant + neighborhood
    const merchant = await this.prisma.merchant.findFirstOrThrow({
      where: { user: { id: merchantUserId }, isActive: true },
      select: { id: true, neighborhoodId: true },
    })

    const streamId = randomUUID()
    const agoraChannelId = `hamama-stream-${streamId}`
    const appId = process.env['AGORA_APP_ID'] ?? 'dev-app-id'

    const agoraToken = generateAgoraRtcToken(agoraChannelId, 0, 'publisher')

    await this.prisma.liveStreamSession.create({
      data: {
        id: streamId,
        merchantId: merchant.id,
        neighborhoodId: merchant.neighborhoodId,
        status: 'live',
        startedAt: new Date(),
        agoraChannelId,
        saveRecording: false,
      },
    })

    // Initialise viewer count in Redis
    await this.redis.set(viewerKey(streamId), '0', VIEWER_TTL)

    this.logger.log(`Stream ${streamId} started by merchant ${merchant.id}`)

    return { streamId, agoraChannelId, agoraToken, appId }
  }

  // ─── PATCH /merchant/stream/:id/end ──────────────────────────────────────────

  /**
   * AC4: End an active stream.
   * Sets status → 'ended', records endedAt.
   * Syncs final viewer count to peakViewers before clearing Redis key.
   */
  async endStream(streamId: string, merchantUserId: string): Promise<void> {
    const merchant = await this.prisma.merchant.findFirstOrThrow({
      where: { user: { id: merchantUserId } },
      select: { id: true },
    })

    const session = await this.prisma.liveStreamSession.findUnique({
      where: { id: streamId },
    })
    if (!session) {
      throw new NotFoundException({ message: 'Stream not found', code: 'STREAM_NOT_FOUND' })
    }
    if (session.merchantId !== merchant.id) {
      throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' })
    }

    // Sync final viewer count
    const viewersRaw = await this.redis.get(viewerKey(streamId))
    const viewers = parseInt(viewersRaw ?? '0', 10)

    await this.prisma.liveStreamSession.update({
      where: { id: streamId },
      data: {
        status: 'ended',
        endedAt: new Date(),
        peakViewers: Math.max(session.peakViewers, viewers),
      },
    })

    // Clean up Redis key
    await this.redis.del(viewerKey(streamId))

    this.logger.log(`Stream ${streamId} ended`)
  }

  // ─── GET /neighborhoods/:id/streams ──────────────────────────────────────────

  /**
   * AC2: List active streams in a neighborhood with live viewer count.
   * Used by customer home screen LiveStreamRow (15s polling).
   */
  async getNeighborhoodStreams(neighborhoodId: string): Promise<NeighborhoodStreamsResponse> {
    const sessions = await this.prisma.liveStreamSession.findMany({
      where: { neighborhoodId, status: 'live' },
      include: { merchant: { select: { id: true, name: true } } },
      orderBy: { startedAt: 'desc' },
    })

    const streams: LiveStreamThumbnail[] = await Promise.all(
      sessions.map(async (s) => {
        const viewersRaw = await this.redis.get(viewerKey(s.id))
        const viewerCount = parseInt(viewersRaw ?? String(s.peakViewers), 10)
        return {
          merchantId: s.merchant.id,
          merchantName: s.merchant.name,
          streamId: s.id,
          viewerCount,
        }
      }),
    )

    return { streams }
  }

  // ─── POST /stream/:id/join ───────────────────────────────────────────────────

  /**
   * AC3: Customer joins stream — generates viewer Agora token, increments Redis counter.
   */
  async joinStream(streamId: string): Promise<JoinStreamResponse> {
    const session = await this.prisma.liveStreamSession.findUnique({
      where: { id: streamId },
    })
    if (!session || session.status !== 'live') {
      throw new NotFoundException({ message: 'Stream not found or not live', code: 'STREAM_NOT_LIVE' })
    }

    const viewers = await this.redis.incr(viewerKey(streamId))
    await this.redis.expire(viewerKey(streamId), VIEWER_TTL)

    const appId = process.env['AGORA_APP_ID'] ?? 'dev-app-id'
    const agoraToken = generateAgoraRtcToken(session.agoraChannelId, viewers, 'subscriber')

    return {
      agoraToken,
      agoraChannelId: session.agoraChannelId,
      appId,
      viewerCount: viewers,
    }
  }

  // ─── POST /stream/:id/leave ──────────────────────────────────────────────────

  /**
   * Decrement viewer count when customer leaves.
   */
  async leaveStream(streamId: string): Promise<void> {
    const count = await this.redis.decr(viewerKey(streamId))
    // Prevent negative counts (e.g., if key expired between join and leave)
    if (count < 0) {
      await this.redis.set(viewerKey(streamId), '0', VIEWER_TTL)
    }
  }

  // ─── GET /merchant/stream/history ────────────────────────────────────────────

  /**
   * AC7: Return paginated past stream history for the authenticated merchant.
   */
  async getMerchantStreamHistory(merchantUserId: string): Promise<MerchantStreamHistoryResponse> {
    const merchant = await this.prisma.merchant.findFirstOrThrow({
      where: { user: { id: merchantUserId } },
      select: { id: true },
    })

    const sessions = await this.prisma.liveStreamSession.findMany({
      where: { merchantId: merchant.id },
      orderBy: { startedAt: 'desc' },
      take: 50,
    })

    const items: StreamHistoryItem[] = sessions.map((s) => {
      const durationMs =
        s.endedAt != null ? s.endedAt.getTime() - s.startedAt.getTime() : undefined
      return {
        id: s.id,
        startedAt: s.startedAt.toISOString(),
        endedAt: s.endedAt?.toISOString(),
        durationMinutes: durationMs != null ? Math.round(durationMs / 60000) : undefined,
        peakViewers: s.peakViewers,
        totalOrdersDuringStream: s.totalOrdersDuringStream,
        saveRecording: s.saveRecording,
      }
    })

    return { sessions: items }
  }

  // ─── PATCH /merchant/stream/:id/save-recording ───────────────────────────────

  /**
   * AC6: Toggle save-recording flag on an active stream.
   */
  async updateSaveRecording(
    streamId: string,
    merchantUserId: string,
    saveRecording: boolean,
  ): Promise<void> {
    const merchant = await this.prisma.merchant.findFirstOrThrow({
      where: { user: { id: merchantUserId } },
      select: { id: true },
    })
    const session = await this.prisma.liveStreamSession.findUnique({
      where: { id: streamId },
    })
    if (!session) {
      throw new NotFoundException({ message: 'Stream not found', code: 'STREAM_NOT_FOUND' })
    }
    if (session.merchantId !== merchant.id) {
      throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' })
    }
    await this.prisma.liveStreamSession.update({
      where: { id: streamId },
      data: { saveRecording },
    })
  }

  // ─── Cron: sync Redis viewer counts → DB peakViewers ─────────────────────────

  /**
   * AC5: Every 10 seconds, sync Redis viewer counts to DB peakViewers
   * for all currently live sessions.
   */
  @Cron('*/10 * * * * *')
  async syncViewerCounts(): Promise<void> {
    const liveSessions = await this.prisma.liveStreamSession.findMany({
      where: { status: 'live' },
      select: { id: true, peakViewers: true },
    })

    await Promise.allSettled(
      liveSessions.map(async (session) => {
        const raw = await this.redis.get(viewerKey(session.id))
        const current = parseInt(raw ?? '0', 10)
        if (current > session.peakViewers) {
          await this.prisma.liveStreamSession.update({
            where: { id: session.id },
            data: { peakViewers: current },
          })
        }
      }),
    )
  }
}
