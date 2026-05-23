/**
 * VoiceOrdersService unit tests — Story 12.3: Arabic Voice Ordering
 *
 * AC2: parseTranscript returns parsed items above confidence threshold.
 * AC3: parseTranscript returns low_confidence when no match exceeds threshold.
 *
 * Covers:
 *   - Arabic normalizer (tashkeel, alef variants, ة→ه, ى→ي)
 *   - Number extraction (Arabic-Indic digits, spelled-out numbers)
 *   - Confidence threshold routing to low_confidence
 *   - Neighborhood/availability filter (via repository mock)
 *   - Deterministic ordering
 */
import {
  VoiceOrdersService,
  normalizeArabic,
  arabicIndicToWestern,
  tokenize,
  tokenToNumber,
  extractNumberAndUnit,
  computeProductConfidence,
} from '../voice-orders.service'
import { VoiceOrdersRepository, type AvailableProductRow } from '../voice-orders.repository'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeProduct(overrides: Partial<AvailableProductRow> = {}): AvailableProductRow {
  return {
    id: 'prod-1',
    name: 'طماطم',
    price: 10,
    merchantId: 'merchant-1',
    merchantName: 'سوبر ماركت',
    ...overrides,
  }
}

// ─── Unit tests: normalizeArabic ──────────────────────────────────────────────

describe('normalizeArabic', () => {
  it('strips tashkeel (harakat)', () => {
    expect(normalizeArabic('طَمَاطِم')).toBe('طماطم')
    expect(normalizeArabic('كِتَابٌ')).toBe('كتاب')
  })

  it('strips tatweel (kashida)', () => {
    expect(normalizeArabic('طمـاطم')).toBe('طماطم')
  })

  it('folds alef variants أ إ آ ٱ → ا', () => {
    expect(normalizeArabic('أرز')).toBe('ارز')
    expect(normalizeArabic('إسكندرية')).toBe('اسكندريه')
    expect(normalizeArabic('آمن')).toBe('امن')
  })

  it('converts ة → ه (ta marbuta)', () => {
    expect(normalizeArabic('طماطمة')).toBe('طماطمه')
    expect(normalizeArabic('علبة')).toBe('علبه')
    expect(normalizeArabic('تلاتة')).toBe('تلاته')
  })

  it('converts ى → ي (alef maqsura)', () => {
    expect(normalizeArabic('كنافى')).toBe('كنافي')
    expect(normalizeArabic('على')).toBe('علي')
  })

  it('handles combined normalizations', () => {
    expect(normalizeArabic('أَرُزٌّ مَصْرِيَّة')).toBe('ارز مصريه')
  })
})

// ─── Unit tests: arabicIndicToWestern ────────────────────────────────────────

describe('arabicIndicToWestern', () => {
  it('converts Arabic-Indic digits to Western', () => {
    expect(arabicIndicToWestern('٣')).toBe('3')
    expect(arabicIndicToWestern('١٠')).toBe('10')
    expect(arabicIndicToWestern('٠')).toBe('0')
    expect(arabicIndicToWestern('٩')).toBe('9')
  })

  it('leaves already-Western digits unchanged', () => {
    expect(arabicIndicToWestern('3 كيلو')).toBe('3 كيلو')
  })
})

// ─── Unit tests: tokenToNumber ────────────────────────────────────────────────

describe('tokenToNumber', () => {
  it('parses Western digit tokens', () => {
    expect(tokenToNumber('3')).toBe(3)
    expect(tokenToNumber('10')).toBe(10)
  })

  it('parses Arabic-Indic digit tokens after western conversion', () => {
    // Token would already be western-converted before this function in service
    expect(tokenToNumber('3')).toBe(3)
  })

  it('parses spelled-out Arabic numbers (normalized forms)', () => {
    expect(tokenToNumber('واحد')).toBe(1)
    expect(tokenToNumber('اتنين')).toBe(2)
    expect(tokenToNumber('تلاته')).toBe(3)   // from تلاتة after ة→ه
    expect(tokenToNumber('اربع')).toBe(4)
    expect(tokenToNumber('خمس')).toBe(5)
    expect(tokenToNumber('عشر')).toBe(10)
  })

  it('strips leading و conjunction before parsing number', () => {
    expect(tokenToNumber('واتنين')).toBe(2)   // و + اتنين
    expect(tokenToNumber('وعشر')).toBe(10)
  })

  it('returns null for non-number tokens', () => {
    expect(tokenToNumber('طماطم')).toBeNull()
    expect(tokenToNumber('كيلو')).toBeNull()
    expect(tokenToNumber('')).toBeNull()
  })
})

// ─── Unit tests: extractNumberAndUnit ────────────────────────────────────────

describe('extractNumberAndUnit', () => {
  it('extracts quantity from token list', () => {
    const { quantity } = extractNumberAndUnit(['3', 'كيلو', 'طماطم'])
    expect(quantity).toBe(3)
  })

  it('extracts spelled-out quantity', () => {
    const { quantity } = extractNumberAndUnit(['تلاته', 'علبه', 'جبن'])
    expect(quantity).toBe(3)
  })

  it('defaults quantity to 1 when no number found', () => {
    const { quantity } = extractNumberAndUnit(['طماطم', 'وجبن'])
    expect(quantity).toBe(1)
  })

  it('extracts unit from token list', () => {
    const { unit } = extractNumberAndUnit(['كيلو', 'طماطم'])
    expect(unit).toBe('kg')
  })

  it('extracts علبه as box unit', () => {
    const { unit } = extractNumberAndUnit(['2', 'علبه', 'جبن'])
    expect(unit).toBe('box')
  })

  it('returns null unit when none found', () => {
    const { unit } = extractNumberAndUnit(['طماطم'])
    expect(unit).toBeNull()
  })
})

// ─── Unit tests: computeProductConfidence ────────────────────────────────────

describe('computeProductConfidence', () => {
  it('returns 1.0 when all key tokens match', () => {
    const tokens = new Set(['طماطم'])
    expect(computeProductConfidence('طماطم', tokens)).toBe(1)
  })

  it('returns 0.5 when half of key tokens match', () => {
    const tokens = new Set(['طماطم'])
    // Product "طماطم طازجه" has 2 key tokens; only "طماطم" in tokens
    // "طازجه" is a stopword so only "طماطم" is a key token → should still be 1
    // Use a product with 2 non-stopword tokens
    const tokens2 = new Set(['عيش'])
    expect(computeProductConfidence('عيش بلدي', tokens2)).toBeCloseTo(0.5, 1)
  })

  it('returns 0 when no key tokens match', () => {
    const tokens = new Set(['جبن'])
    expect(computeProductConfidence('طماطم', tokens)).toBe(0)
  })

  it('ignores stopword tokens in product name', () => {
    // "عايز" is a stopword — not counted
    const tokens = new Set(['طماطم'])
    expect(computeProductConfidence('طماطم طازجه', tokens)).toBe(1)
  })
})

// ─── Service integration tests ────────────────────────────────────────────────

describe('VoiceOrdersService.parseTranscript', () => {
  let service: VoiceOrdersService
  let repo: jest.Mocked<VoiceOrdersRepository>

  beforeEach(() => {
    repo = {
      findAvailableProducts: jest.fn(),
    } as unknown as jest.Mocked<VoiceOrdersRepository>

    service = new VoiceOrdersService(repo)
  })

  it('returns parsed mode when high-confidence product found', async () => {
    repo.findAvailableProducts.mockResolvedValue([
      makeProduct({ id: 'p1', name: 'طماطم' }),
    ])

    const result = await service.parseTranscript('عايز طماطم', 'hood-1')

    expect(result.mode).toBe('parsed')
    expect(result.items).toHaveLength(1)
    expect(result.items[0]!.productCandidates[0]!.id).toBe('p1')
    expect(result.items[0]!.confidence).toBeGreaterThanOrEqual(0.55)
    expect(result.fallbackQuery).toBeNull()
  })

  it('returns low_confidence mode when no product matches', async () => {
    repo.findAvailableProducts.mockResolvedValue([
      makeProduct({ name: 'جبن' }),
    ])

    const result = await service.parseTranscript('عايز طماطم', 'hood-1')

    expect(result.mode).toBe('low_confidence')
    expect(result.fallbackQuery).toBe('عايز طماطم')
  })

  it('returns low_confidence when no content tokens found', async () => {
    repo.findAvailableProducts.mockResolvedValue([makeProduct()])
    // Only stopwords in transcript
    const result = await service.parseTranscript('عايز ممكن', 'hood-1')
    expect(result.mode).toBe('low_confidence')
  })

  it('filters out products from other neighborhoods (via repo mock)', async () => {
    // Repository only returns products for the requested neighborhood
    repo.findAvailableProducts.mockResolvedValue([])
    const result = await service.parseTranscript('طماطم', 'hood-OTHER')
    expect(result.mode).toBe('low_confidence')
    expect(repo.findAvailableProducts).toHaveBeenCalledWith('hood-OTHER')
  })

  it('normalizes tashkeel in transcript before matching', async () => {
    repo.findAvailableProducts.mockResolvedValue([
      makeProduct({ id: 'p-tomato', name: 'طماطم' }),
    ])

    // Transcript with tashkeel — should still match
    const result = await service.parseTranscript('طَمَاطِم', 'hood-1')

    expect(result.mode).toBe('parsed')
    expect(result.items[0]!.productCandidates[0]!.id).toBe('p-tomato')
  })

  it('extracts quantity from spelled-out Arabic number', async () => {
    repo.findAvailableProducts.mockResolvedValue([
      makeProduct({ id: 'p1', name: 'طماطم' }),
    ])

    const result = await service.parseTranscript('تلاتة طماطم', 'hood-1')

    expect(result.mode).toBe('parsed')
    expect(result.items[0]!.quantity).toBe(3)
  })

  it('extracts quantity from Arabic-Indic digit', async () => {
    repo.findAvailableProducts.mockResolvedValue([
      makeProduct({ id: 'p1', name: 'طماطم' }),
    ])

    const result = await service.parseTranscript('٢ طماطم', 'hood-1')

    expect(result.mode).toBe('parsed')
    expect(result.items[0]!.quantity).toBe(2)
  })

  it('defaults quantity to 1 when no number in transcript', async () => {
    repo.findAvailableProducts.mockResolvedValue([
      makeProduct({ id: 'p1', name: 'طماطم' }),
    ])

    const result = await service.parseTranscript('طماطم', 'hood-1')

    expect(result.mode).toBe('parsed')
    expect(result.items[0]!.quantity).toBe(1)
  })

  it('extracts unit from transcript', async () => {
    repo.findAvailableProducts.mockResolvedValue([
      makeProduct({ id: 'p1', name: 'طماطم' }),
    ])

    const result = await service.parseTranscript('كيلو طماطم', 'hood-1')

    expect(result.mode).toBe('parsed')
    expect(result.items[0]!.unit).toBe('kg')
  })

  it('is deterministic — same input returns same output', async () => {
    const products = [
      makeProduct({ id: 'p1', name: 'طماطم طازجة' }),
      makeProduct({ id: 'p2', name: 'طماطم مصرية', merchantId: 'merchant-2' }),
    ]
    repo.findAvailableProducts.mockResolvedValue(products)

    const r1 = await service.parseTranscript('طماطم', 'hood-1')
    const r2 = await service.parseTranscript('طماطم', 'hood-1')

    expect(r1).toEqual(r2)
  })

  it('does not include the same product in multiple items (deduplication)', async () => {
    repo.findAvailableProducts.mockResolvedValue([
      makeProduct({ id: 'p1', name: 'جبن ابيض' }),
    ])

    // Transcript contains both tokens of the product name
    const result = await service.parseTranscript('جبن ابيض', 'hood-1')

    // Product should appear in the first matching token's item only
    const allProductIds = result.items.flatMap((i) =>
      i.productCandidates.map((c) => c.id),
    )
    const unique = new Set(allProductIds)
    expect(unique.size).toBe(allProductIds.length)
  })
})
