/**
 * Live Stream Types — Story 14-3: Live Kitchen Streaming
 *
 * Shared types for Agora RTC-based live kitchen streaming.
 * Merchants broadcast; customers discover and watch via neighborhood home screen.
 */

export type LiveStreamStatus = 'idle' | 'live' | 'ended'

/**
 * Full session record (used internally and in merchant history).
 */
export interface LiveStreamSession {
  id: string
  merchantId: string
  neighborhoodId: string
  status: LiveStreamStatus
  startedAt: string
  endedAt?: string
  viewerCount: number
  saveRecording: boolean
  /** Agora channel name: hamama-stream-{id} */
  agoraChannelId: string
}

/**
 * Lightweight thumbnail shown in the customer "مطابخ مباشرة 🔴" row.
 */
export interface LiveStreamThumbnail {
  merchantId: string
  merchantName: string
  streamId: string
  viewerCount: number
  thumbnailUrl?: string
}

/**
 * Response from POST /merchant/stream/start — returned to merchant app.
 */
export interface StartStreamResponse {
  streamId: string
  agoraChannelId: string
  /** Short-lived RTC token (1h expiry); generated server-side from AGORA_APP_CERTIFICATE */
  agoraToken: string
  appId: string
}

/**
 * Response from POST /stream/:id/join — returned to customer viewer app.
 */
export interface JoinStreamResponse {
  agoraToken: string
  agoraChannelId: string
  appId: string
  viewerCount: number
}

/**
 * Response from GET /neighborhoods/:id/streams — customer discovery.
 */
export interface NeighborhoodStreamsResponse {
  streams: LiveStreamThumbnail[]
}

/**
 * Single entry in the merchant's broadcast history list.
 */
export interface StreamHistoryItem {
  id: string
  startedAt: string
  endedAt?: string
  /** Total duration in minutes; undefined if stream still live */
  durationMinutes?: number
  peakViewers: number
  totalOrdersDuringStream: number
  saveRecording: boolean
}

/**
 * Response from GET /merchant/stream/history.
 */
export interface MerchantStreamHistoryResponse {
  sessions: StreamHistoryItem[]
}
