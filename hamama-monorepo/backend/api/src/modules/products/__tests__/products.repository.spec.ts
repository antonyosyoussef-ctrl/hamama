import { ProductsRepository } from '../products.repository'
import { PrismaService } from '../../../prisma/prisma.service'

const mockFindMany = jest.fn()
const mockCount = jest.fn()
const mockMerchantFindFirst = jest.fn()
const mockFindUnique = jest.fn()
const mockUpdate = jest.fn()
const mockQueryRaw = jest.fn()

const prisma = {
  merchant: { findFirst: mockMerchantFindFirst },
  product: {
    findMany: mockFindMany,
    count: mockCount,
    findUnique: mockFindUnique,
    update: mockUpdate,
  },
  $queryRaw: mockQueryRaw,
} as unknown as PrismaService

describe('ProductsRepository — availability filters', () => {
  let repository: ProductsRepository

  beforeEach(() => {
    jest.clearAllMocks()
    repository = new ProductsRepository(prisma)
    mockFindMany.mockResolvedValue([])
    mockCount.mockResolvedValue(0)
    mockQueryRaw.mockResolvedValue([])
  })

  it('filters popular products to available products from active merchants', async () => {
    await repository.findPopular('neighborhood-001', 10)

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isAvailable: true,
          merchant: { isActive: true },
        }),
      }),
    )
  })

  it('filters search results to available products from active merchants', async () => {
    await repository.search('neighborhood-001', ' عيش ', 30)

    const sqlArg = mockQueryRaw.mock.calls[0]![0] as { sql?: string; values?: unknown[] }
    expect(mockQueryRaw).toHaveBeenCalledTimes(1)
    expect(sqlArg.sql).toContain('p.is_available = true')
    expect(sqlArg.sql).toContain('m.is_active = true')
    expect(sqlArg.sql).toContain('p.name ILIKE')
    expect(sqlArg.values).toEqual(expect.arrayContaining(['neighborhood-001', '%عيش%', 'عيش%', 30]))
    expect(mockFindMany).not.toHaveBeenCalled()
  })

  it('orders search results by prefix relevance before newest fallback', async () => {
    await repository.search('neighborhood-001', 'لبن', 10)

    const sqlArg = mockQueryRaw.mock.calls[0]![0] as { sql?: string }
    expect(sqlArg.sql).toContain('CASE WHEN p.name ILIKE')
    expect(sqlArg.sql).toContain('THEN 0 ELSE 1 END')
    expect(sqlArg.sql).toContain('p.created_at DESC')
  })

  it('filters category results to available products from active merchants', async () => {
    await repository.findByCategory('neighborhood-001', 'dairy', 30)

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          category: 'dairy',
          isAvailable: true,
          merchant: { isActive: true },
        }),
      }),
    )
  })

  it('counts search totals with the same availability filter', async () => {
    await repository.countSearch('neighborhood-001', 'لبن')

    expect(mockCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isAvailable: true,
          merchant: { isActive: true },
          name: { contains: 'لبن', mode: 'insensitive' },
        }),
      }),
    )
  })

  it('updates only the binary isAvailable field for merchant inventory changes', async () => {
    mockUpdate.mockResolvedValue({ id: 'product-001', isAvailable: false })

    await repository.updateProductAvailability('product-001', false)

    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: 'product-001' },
      data: { isAvailable: false },
      select: { id: true, isAvailable: true },
    })
  })
})

describe('ProductsRepository — findMerchantRatings()', () => {
  let repository: ProductsRepository

  beforeEach(() => {
    jest.clearAllMocks()
    repository = new ProductsRepository(prisma)
  })

  it('returns empty Map immediately when given empty merchantIds array', async () => {
    const result = await repository.findMerchantRatings([])

    expect(result.size).toBe(0)
    expect(mockQueryRaw).not.toHaveBeenCalled()
  })

  it('runs a single query for all merchant IDs (no N+1)', async () => {
    mockQueryRaw.mockResolvedValue([])

    await repository.findMerchantRatings(['merch-1', 'merch-2', 'merch-3'])

    // One query, not three
    expect(mockQueryRaw).toHaveBeenCalledTimes(1)
  })

  it('returns numeric averageRating and null displayLabel for merchants with ≥5 ratings', async () => {
    mockQueryRaw.mockResolvedValue([
      { merchantId: 'merch-1', reviewCount: BigInt(8), averageRating: 4.3 },
    ])

    const result = await repository.findMerchantRatings(['merch-1'])

    expect(result.get('merch-1')).toEqual({
      averageRating: 4.3,
      reviewCount: 8,
      displayLabel: null,
    })
  })

  it('returns null averageRating and تقييم جديد label when reviewCount < 5', async () => {
    mockQueryRaw.mockResolvedValue([
      { merchantId: 'merch-new', reviewCount: BigInt(3), averageRating: 5.0 },
    ])

    const result = await repository.findMerchantRatings(['merch-new'])

    expect(result.get('merch-new')).toEqual({
      averageRating: null,
      reviewCount: 3,
      displayLabel: 'تقييم جديد',
    })
  })

  it('returns null averageRating exactly at the low-sample boundary (count=4)', async () => {
    mockQueryRaw.mockResolvedValue([
      { merchantId: 'merch-edge', reviewCount: BigInt(4), averageRating: 4.8 },
    ])

    const result = await repository.findMerchantRatings(['merch-edge'])

    expect(result.get('merch-edge')!.averageRating).toBeNull()
    expect(result.get('merch-edge')!.displayLabel).toBe('تقييم جديد')
  })

  it('returns numeric averageRating at exact threshold (count=5)', async () => {
    mockQueryRaw.mockResolvedValue([
      { merchantId: 'merch-threshold', reviewCount: BigInt(5), averageRating: 4.0 },
    ])

    const result = await repository.findMerchantRatings(['merch-threshold'])

    expect(result.get('merch-threshold')!.averageRating).toBe(4.0)
    expect(result.get('merch-threshold')!.displayLabel).toBeNull()
  })

  it('returns empty Map when no ratings exist for given merchants', async () => {
    mockQueryRaw.mockResolvedValue([])

    const result = await repository.findMerchantRatings(['merch-1', 'merch-2'])

    expect(result.size).toBe(0)
  })
})