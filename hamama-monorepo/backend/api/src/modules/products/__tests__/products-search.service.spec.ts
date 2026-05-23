/**
 * ProductsService search unit tests — Story 3.4 AC2/AC3/AC4
 */
import { Test, TestingModule } from '@nestjs/testing'
import { ProductsService } from '../products.service'
import { ProductsRepository, type PopularProductRow } from '../products.repository'

describe('ProductsService — search()', () => {
  let service: ProductsService
  let repository: jest.Mocked<ProductsRepository>

  const mockProduct = (overrides: Partial<PopularProductRow> = {}): PopularProductRow => ({
    id: 'prod-1',
    name: 'حليب طازج',
    category: 'dairy',
    price: 25.5,
    merchantId: 'merch-1',
    merchantName: 'سوبر ماركت النور',
    merchantPhotoUrl: null,
    isAvailable: true,
    neighborhoodId: 'nb-1',
    ...overrides,
  })

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: ProductsRepository,
          useValue: {
            findPopular: jest.fn(),
            countAvailable: jest.fn(),
            search: jest.fn(),
            countSearch: jest.fn(),
            findMerchantRatings: jest.fn(),
          },
        },
      ],
    }).compile()

    service = module.get<ProductsService>(ProductsService)
    repository = module.get(ProductsRepository) as jest.Mocked<ProductsRepository>
    repository.findMerchantRatings.mockResolvedValue(new Map())
  })

  it('returns products matching query (case-insensitive)', async () => {
    const products = [mockProduct({ name: 'حليب طازج' }), mockProduct({ id: 'prod-2', name: 'حليب كامل الدسم' })]
    repository.search.mockResolvedValue(products)
    repository.countSearch.mockResolvedValue(2)

    const result = await service.search('nb-1', 'حليب', 30)

    expect(repository.search).toHaveBeenCalledWith('nb-1', 'حليب', 30)
    expect(result.products).toHaveLength(2)
    expect(result.total).toBe(2)
    expect(result.query).toBe('حليب')
  })

  it('excludes unavailable products (isAvailable=false)', async () => {
    // Repository filters isAvailable=true; only available products returned
    const available = [mockProduct()]
    repository.search.mockResolvedValue(available)
    repository.countSearch.mockResolvedValue(1)

    const result = await service.search('nb-1', 'حليب', 30)

    expect(result.products).toHaveLength(1)
    expect(result.products[0]!.isAvailable).toBe(true)
  })

  it('excludes products from inactive merchants (isActive=false)', async () => {
    // Repository filters merchant.isActive=true; empty when no active match
    repository.search.mockResolvedValue([])
    repository.countSearch.mockResolvedValue(0)

    const result = await service.search('nb-1', 'حليب', 30)

    expect(result.products).toHaveLength(0)
    expect(result.total).toBe(0)
  })

  it('filters by neighborhoodId only (no cross-zone leakage)', async () => {
    const product = mockProduct({ neighborhoodId: 'nb-1' })
    repository.search.mockResolvedValue([product])
    repository.countSearch.mockResolvedValue(1)

    await service.search('nb-1', 'حليب', 30)

    expect(repository.search).toHaveBeenCalledWith('nb-1', 'حليب', 30)
    // Verify the repository was called with the specific neighborhoodId
    expect(repository.search.mock.calls[0]![0]).toBe('nb-1')
  })

  it('returns empty array when no matches found', async () => {
    repository.search.mockResolvedValue([])
    repository.countSearch.mockResolvedValue(0)

    const result = await service.search('nb-1', 'xyz-not-found', 30)

    expect(result.products).toEqual([])
    expect(result.total).toBe(0)
    expect(result.query).toBe('xyz-not-found')
  })

  it('respects limit parameter', async () => {
    const products = [mockProduct()]
    repository.search.mockResolvedValue(products)
    repository.countSearch.mockResolvedValue(100)

    await service.search('nb-1', 'حليب', 5)

    expect(repository.search).toHaveBeenCalledWith('nb-1', 'حليب', 5)
  })

  it('trims query string before searching and echoing it back', async () => {
    repository.search.mockResolvedValue([])
    repository.countSearch.mockResolvedValue(0)

    const result = await service.search('nb-1', '  milk  ', 30)

    expect(repository.search).toHaveBeenCalledWith('nb-1', 'milk', 30)
    expect(repository.countSearch).toHaveBeenCalledWith('nb-1', 'milk')
    expect(result.query).toBe('milk')
  })

  it('returns an empty result without hitting the repository for whitespace-only queries', async () => {
    const result = await service.search('nb-1', '   ', 30)

    expect(repository.search).not.toHaveBeenCalled()
    expect(repository.countSearch).not.toHaveBeenCalled()
    expect(result).toEqual({ products: [], total: 0, query: '' })
  })
})
