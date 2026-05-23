/**
 * Voice Order Types — Story 12.3: Arabic Voice Ordering
 *
 * Shared contract between backend and customer app.
 */

// ─── Request ──────────────────────────────────────────────────────────────────

export interface VoiceParseRequest {
  transcript: string
  neighborhoodId: string
}

// ─── Response ─────────────────────────────────────────────────────────────────

export interface VoiceProductCandidate {
  id: string
  name: string
  price: number
  merchantId: string
  merchantName: string
}

export interface VoiceParsedItem {
  /** The transcript token that matched this item */
  rawText: string
  /** Top product candidates sorted by confidence descending */
  productCandidates: VoiceProductCandidate[]
  quantity: number
  unit: string | null
  confidence: number
}

export interface VoiceParseResponse {
  /**
   * parsed: at least one item cleared the confidence threshold.
   * low_confidence: no item cleared threshold — use fallbackQuery for text search.
   */
  mode: 'parsed' | 'low_confidence'
  items: VoiceParsedItem[]
  /** Populated when mode is low_confidence — original transcript for prefilling search */
  fallbackQuery: string | null
}
