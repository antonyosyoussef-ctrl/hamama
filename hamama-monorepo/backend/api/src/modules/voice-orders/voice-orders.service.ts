/**
 * VoiceOrdersService — Story 12.3: Arabic Voice Ordering
 *
 * Deterministic in-process Arabic transcript parser.
 * No external NLP service — uses normalization + ILIKE-style token overlap.
 *
 * Algorithm:
 *   1. Normalize transcript (strip tashkeel, fold alef variants, ة→ه, ى→ي).
 *   2. Tokenize and extract quantity + unit.
 *   3. For each content token in transcript, find neighborhood products whose
 *      normalized name contains it.
 *   4. Compute confidence = matched key-name tokens / total key-name tokens.
 *   5. Items with any candidate ≥ VOICE_CONFIDENCE_THRESHOLD → mode 'parsed'.
 *   6. Otherwise → mode 'low_confidence', fallbackQuery = original transcript.
 */
import { Injectable } from '@nestjs/common'
import type { VoiceParsedItem, VoiceParseResponse, VoiceProductCandidate } from '@hamama/shared-types'
import { AvailableProductRow, VoiceOrdersRepository } from './voice-orders.repository'

// ─── Confidence Threshold ─────────────────────────────────────────────────────

const CONFIDENCE_THRESHOLD = parseFloat(
  process.env['VOICE_CONFIDENCE_THRESHOLD'] ?? '0.55',
)

// ─── Arabic Normalizer ────────────────────────────────────────────────────────

/**
 * Normalize Arabic text:
 *   - Strip tashkeel (diacritics U+064B–U+065F) and tatweel (U+0640)
 *   - Strip superscript alef (U+0670)
 *   - Fold alef variants أ إ آ ٱ → ا
 *   - ta marbuta ة → ha ه
 *   - alef maqsura ى → ya ي
 */
export function normalizeArabic(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // tashkeel + tatweel
    .replace(/[أإآٱ]/g, 'ا')                      // alef variants → bare alef
    .replace(/ة/g, 'ه')                           // ta marbuta → ha
    .replace(/ى/g, 'ي')                           // alef maqsura → ya
    .trim()
}

/** Convert Arabic-Indic digits (٠–٩) to Western (0–9). */
export function arabicIndicToWestern(text: string): string {
  return text.replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
}

/** Split text into non-empty whitespace/punctuation-delimited tokens. */
export function tokenize(text: string): string[] {
  return text
    .split(/[\s\u060C\u061F!,.،؟\-]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

// ─── Number Lexicon ────────────────────────────────────────────────────────────
// Keys are pre-normalized (after normalizeArabic). Note ة→ه and أ→ا applied.

const NUMBER_LEXICON: ReadonlyMap<string, number> = new Map([
  ['واحد', 1], ['واحده', 1],
  ['اتنين', 2], ['اثنين', 2], ['اثنان', 2], ['اتنان', 2],
  ['ثلاث', 3], ['تلاته', 3],
  ['اربع', 4], ['اربعه', 4],
  ['خمس', 5], ['خمسه', 5],
  ['ست', 6], ['سته', 6],
  ['سبع', 7], ['سبعه', 7],
  ['ثمان', 8], ['ثمانيه', 8], ['تمان', 8], ['تمانيه', 8],
  ['تسع', 9], ['تسعه', 9],
  ['عشر', 10], ['عشره', 10],
])

// ─── Unit Lexicon ──────────────────────────────────────────────────────────────
// Keys are pre-normalized (ة→ه).

const UNIT_LEXICON: ReadonlyMap<string, string> = new Map([
  ['كيلو', 'kg'],
  ['كيلوجرام', 'kg'],
  ['علبه', 'box'],
  ['علب', 'box'],
  ['حبه', 'piece'],
  ['حبات', 'piece'],
  ['نص', 'half'],
  ['ربع', 'quarter'],
  ['كيس', 'bag'],
  ['اكياس', 'bag'],
])

// ─── Stopwords ─────────────────────────────────────────────────────────────────
// Excluded from product-name key tokens during confidence calculation.
// Also excluded from transcript content-token extraction.
// Values already normalized.

const STOPWORDS: ReadonlySet<string> = new Set([
  'في', 'من', 'علي', 'مع', 'الي', 'هو', 'هي', 'هم', 'ال',
  'عايز', 'عاوز', 'ممكن', 'بدي', 'اجيب', 'اشتري', 'هات', 'جيب',
  'و', 'اه', 'ايوه', 'لو', 'كمان', 'برضو', 'بس', 'يا',
  'طازج', 'طازجه', 'مصري', 'مصريه', 'اصلي', 'اصليه',
])

// ─── Internal helpers ─────────────────────────────────────────────────────────

/**
 * Try to parse a normalized token as a positive integer.
 * Handles Arabic-Indic digits, Western digits, and spelled-out Arabic numbers.
 * Also strips a leading و (conjunction) before checking the remainder,
 * but only when the bare token is NOT already a known number word.
 */
export function tokenToNumber(normToken: string): number | null {
  // Arabic-Indic or Western digits
  const western = arabicIndicToWestern(normToken)
  const n = parseInt(western, 10)
  if (!isNaN(n) && n > 0) return n

  // Direct spelled-out Arabic number (check BEFORE stripping و to avoid
  // treating واحد as و + احد)
  const direct = NUMBER_LEXICON.get(normToken)
  if (direct !== undefined) return direct

  // Strip leading conjunction و (e.g., "واتنين" → "اتنين") only when the
  // remainder is a recognized number word
  if (normToken.startsWith('و') && normToken.length > 1) {
    const stripped = normToken.slice(1)
    const strippedNum = NUMBER_LEXICON.get(stripped)
    if (strippedNum !== undefined) return strippedNum
  }

  return null
}

/** Extract the first quantity and first unit from a token array. */
export function extractNumberAndUnit(
  tokens: string[],
): { quantity: number; unit: string | null } {
  let quantity = 1
  let unit: string | null = null
  let quantityFound = false

  for (const t of tokens) {
    if (!quantityFound) {
      const n = tokenToNumber(t)
      if (n !== null) {
        quantity = n
        quantityFound = true
        continue
      }
    }
    if (unit === null && UNIT_LEXICON.has(t)) {
      unit = UNIT_LEXICON.get(t) ?? null
    }
  }

  return { quantity, unit }
}

/**
 * Compute confidence for a product name against a set of transcript tokens.
 * confidence = matched_key_tokens / total_key_tokens
 * Key tokens are name tokens that are not stopwords and not numbers (length > 1).
 */
export function computeProductConfidence(
  productNameNorm: string,
  transcriptTokenSet: ReadonlySet<string>,
): number {
  const nameTokens = tokenize(productNameNorm).filter(
    (t) => !STOPWORDS.has(t) && t.length > 1 && tokenToNumber(t) === null,
  )
  if (nameTokens.length === 0) return 0
  const matched = nameTokens.filter((t) => transcriptTokenSet.has(t)).length
  return matched / nameTokens.length
}

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class VoiceOrdersService {
  constructor(private readonly voiceOrdersRepository: VoiceOrdersRepository) {}

  /**
   * Parse an Arabic transcript and map tokens to available neighborhood products.
   *
   * AC2: Returns parsed products on confirmation screen.
   * AC3: Falls back to low_confidence mode when no high-confidence match found.
   */
  async parseTranscript(
    transcript: string,
    neighborhoodId: string,
  ): Promise<VoiceParseResponse> {
    // 1. Normalize and tokenize
    const normTranscript = normalizeArabic(arabicIndicToWestern(transcript))
    const allTokens = tokenize(normTranscript)
    const tokenSet: ReadonlySet<string> = new Set(allTokens)

    // 2. Extract overall quantity and unit (shared across all items in transcript)
    const { quantity, unit } = extractNumberAndUnit(allTokens)

    // 3. Identify content tokens (not stopwords, not numbers, not units, length > 1)
    const contentTokens = [...new Set(
      allTokens.filter(
        (t) =>
          !STOPWORDS.has(t) &&
          t.length > 1 &&
          tokenToNumber(t) === null &&
          !UNIT_LEXICON.has(t),
      ),
    )]

    if (contentTokens.length === 0) {
      return { mode: 'low_confidence', items: [], fallbackQuery: transcript }
    }

    // 4. Fetch available products in neighborhood
    const products = await this.voiceOrdersRepository.findAvailableProducts(neighborhoodId)

    // 5. Build one VoiceParsedItem per content token that has matching products
    const seenProductIds = new Set<string>()
    const items: VoiceParsedItem[] = []

    for (const rawToken of contentTokens) {
      const candidates: Array<{ product: AvailableProductRow; confidence: number }> = []

      for (const product of products) {
        if (seenProductIds.has(product.id)) continue

        const normName = normalizeArabic(product.name)
        const nameTokens = tokenize(normName)

        // Only consider if this content token is in the product's name
        if (!nameTokens.includes(rawToken)) continue

        const confidence = computeProductConfidence(normName, tokenSet)
        if (confidence > 0) {
          candidates.push({ product, confidence })
        }
      }

      if (candidates.length === 0) continue

      // Sort by confidence desc, then name for determinism
      candidates.sort((a, b) =>
        b.confidence !== a.confidence
          ? b.confidence - a.confidence
          : a.product.name.localeCompare(b.product.name),
      )

      candidates.forEach((c) => seenProductIds.add(c.product.id))

      const maxConfidence = candidates[0]!.confidence

      const productCandidates: VoiceProductCandidate[] = candidates.map((c) => ({
        id: c.product.id,
        name: c.product.name,
        price: c.product.price,
        merchantId: c.product.merchantId,
        merchantName: c.product.merchantName,
      }))

      items.push({ rawText: rawToken, productCandidates, quantity, unit, confidence: maxConfidence })
    }

    // 6. Determine mode
    const hasHighConfidence = items.some((item) => item.confidence >= CONFIDENCE_THRESHOLD)

    if (!hasHighConfidence || items.length === 0) {
      return { mode: 'low_confidence', items, fallbackQuery: transcript }
    }

    // 7. Return only items that cleared the threshold
    const parsedItems = items.filter((item) => item.confidence >= CONFIDENCE_THRESHOLD)
    return { mode: 'parsed', items: parsedItems, fallbackQuery: null }
  }
}
