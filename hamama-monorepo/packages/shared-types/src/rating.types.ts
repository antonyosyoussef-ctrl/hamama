// ─── Story 7.2: One-Tap Emoji Rating Flow ─────────────────────────────────────

/**
 * Numeric value 1–5 that maps to an emoji for display.
 *
 *  1 → 😡  (very bad)
 *  2 → 😞  (bad)
 *  3 → 😐  (neutral)
 *  4 → 😊  (good)
 *  5 → 😍  (excellent)
 */
export type EmojiRatingValue = 1 | 2 | 3 | 4 | 5

/** Map from numeric value to its emoji character. */
export const EMOJI_RATING_MAP: Record<EmojiRatingValue, string> = {
  1: '😡',
  2: '😞',
  3: '😐',
  4: '😊',
  5: '😍',
}

/** Arabic label for each emoji rating (used for accessibility). */
export const EMOJI_RATING_LABEL_AR: Record<EmojiRatingValue, string> = {
  1: 'سيء جداً',
  2: 'سيء',
  3: 'عادي',
  4: 'كويس',
  5: 'ممتاز',
}

/** POST /api/v1/orders/:id/rate — request body */
export interface OrderRatingRequest {
  value: EmojiRatingValue
  /** Optional free-text review — must never be required (AC5). */
  review?: string
}

/** POST /api/v1/orders/:id/rate — success response */
export interface OrderRatingResponse {
  orderId: string
  value: EmojiRatingValue
  driverAvgRating: number
  driverRatedDeliveryCount: number
}
