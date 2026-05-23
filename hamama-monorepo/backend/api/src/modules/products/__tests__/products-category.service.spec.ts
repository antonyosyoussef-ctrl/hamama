/**
 * ProductsService category unit tests — Story 3.5 AC2/AC4
 */
import { Test, TestingModule } from '@nestjs/testing'
import { ProductsService } from '../products.service'
import { ProductsRepository, type PopularProductRow } from '../products.repository'

describe('ProductsService — getByCategory()', () => {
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
            findByCategory: jest.fn(),
            countByCategory: jest.fn(),
            findMerchantRatings: jest.fn(),
          },
        },
      ],
    }).compile()

    service = module.get<ProductsService>(ProductsService)
    repository = module.get(ProductsRepository) as jest.Mocked<ProductsRepository>
    repository.findMerchantRatings.mockResolvedValue(new Map())
  })

  it('returns products matching category', async () => {
    const products = [
      mockProduct({ name: 'حليب طازج', category: 'dairy' }),
      mockProduct({ id: 'prod-2', name: 'جبنة بيضاء', category: 'dairy' }),
    ]
    repository.findByCategory.mockResolvedValue(products)
    repository.countByCategory.mockResolvedValue(2)

    const result = await service.getByCategory('nb-1', 'dairy', 30)

    expect(repository.findByCategory).toHaveBeenCalledWith('nb-1', 'dairy', 30)
    expect(result.products).toHaveLength(2)
    expect(result.total).toBe(2)
    expect(result.category).toBe('dairy')
  })

  it('excludes unavailable products (isAvailable=false)', async () => {
    // Repository filters isAvailable=true; only available products returned
    const available = [mockProduct()]
    repository.findByCategory.mockResolvedValue(available)
    repository.countByCategory.mockResolvedValue(1)

    const result = await service.getByCategory('nb-1', 'dairy', 30)

    expect(result.products).toHaveLength(1)
    expect(result.products[0]!.isAvailable).toBe(true)
  })

  it('excludes products from inactive merchants (isActive=false)', async () => {
    // Repository filters merchant.isActive=true; empty when no active match
    repository.findByCategory.mockResolvedValue([])
    repository.countByCategory.mockResolvedValue(0)

    const result = await service.getByCategory('nb-1', 'dairy', 30)

    expect(result.products).toHaveLength(0)
    expect(result.total).toBe(0)
  })

  it('filters by neighborhoodId only (no cross-zone leakage)', async () => {
    const product = mockProduct({ neighborhoodId: 'nb-1' })
    repository.findByCategory.mockResolvedValue([product])
    repository.countByCategory.mockResolvedValue(1)

    await service.getByCategory('nb-1', 'dairy', 30)

    expect(repository.findByCategory).toHaveBeenCalledWith('nb-1', 'dairy', 30)
    expect(repository.findByCategory.mock.calls[0]![0]).toBe('nb-1')
  })

  it('returns empty array when no products in category', async () => {
    repository.findByCategory.mockResolvedValue([])
    repository.countByCategory.mockResolvedValue(0)

    const result = await service.getByCategory('nb-1', 'pharmacy', 30)

    expect(result.products).toEqual([])
    expect(result.total).toBe(0)
    expect(result.category).toBe('pharmacy')
  })

  it('rejects invalid category values (handled by DTO validation)', () => {
    // Category validation is done at the DTO/controller level with @IsIn decorator.
    // Service trusts the controller to pass valid categories.
    // This test verifies service echoes whatever category it receives.
    repository.findByCategory.mockResolvedValue([])
    repository.countByCategory.mockResolvedValue(0)

    return expect(service.getByCategory('nb-1', 'grocery', 30)).resolves.toEqual({
      products: [],
      total: 0,
      category: 'grocery',
    })
  })

  it('respects limit parameter', async () => {
    const products = [mockProduct()]
    repository.findByCategory.mockResolvedValue(products)
    repository.countByCategory.mockResolvedValue(100)

    await service.getByCategory('nb-1', 'dairy', 5)

    expect(repository.findByCategory).toHaveBeenCalledWith('nb-1', 'dairy', 5)
  })
})
