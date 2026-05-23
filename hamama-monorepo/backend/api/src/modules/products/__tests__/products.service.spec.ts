/**
 * ProductsService unit tests — Story 3.3 AC5/AC7
 */
import { Test, TestingModule } from '@nestjs/testing'
import { ProductsService } from '../products.service'
import { ProductsRepository, type PopularProductRow } from '../products.repository'
import type { MerchantRatingSummary } from '@hamama/shared-types'

describe('ProductsService', () => {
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
            findMerchantRatings: jest.fn(),
          },
        },
      ],
    }).compile()

    service = module.get<ProductsService>(ProductsService)
    repository = module.get(ProductsRepository) as jest.Mocked<ProductsRepository>
    repository.findMerchantRatings.mockResolvedValue(new Map())
  })

  it('returns products filtered by neighborhoodId', async () => {
    const products = [mockProduct(), mockProduct({ id: 'prod-2', name: 'جبنة بيضاء' })]
    repository.findPopular.mockResolvedValue(products)
    repository.countAvailable.mockResolvedValue(2)

    const result = await service.getPopular('nb-1', 10)

    expect(repository.findPopular).toHaveBeenCalledWith('nb-1', 10)
    expect(result.products).toHaveLength(2)
    expect(result.total).toBe(2)
  })

  it('excludes unavailable products (handled by repository query)', async () => {
    // Repository already filters isAvailable=true; verify service passes through
    const available = [mockProduct()]
    repository.findPopular.mockResolvedValue(available)
    repository.countAvailable.mockResolvedValue(1)

    const result = await service.getPopular('nb-1', 10)

    expect(result.products).toHaveLength(1)
    expect(result.products[0]!.isAvailable).toBe(true)
  })

  it('excludes products from inactive merchants (handled by repository query)', async () => {
    // Repository already filters merchant.isActive=true; verify empty result when none match
    repository.findPopular.mockResolvedValue([])
    repository.countAvailable.mockResolvedValue(0)

    const result = await service.getPopular('nb-1', 10)

    expect(result.products).toHaveLength(0)
    expect(result.total).toBe(0)
  })

  it('respects limit parameter', async () => {
    const products = [mockProduct()]
    repository.findPopular.mockResolvedValue(products)
    repository.countAvailable.mockResolvedValue(50)

    await service.getPopular('nb-1', 5)

    expect(repository.findPopular).toHaveBeenCalledWith('nb-1', 5)
  })

  it('returns empty array when no products exist', async () => {
    repository.findPopular.mockResolvedValue([])
    repository.countAvailable.mockResolvedValue(0)

    const result = await service.getPopular('nb-1', 10)

    expect(result.products).toEqual([])
    expect(result.total).toBe(0)
  })

  // Story 7.6: Rating summary attachment
  it('attaches rating summary to products when ratings exist', async () => {
    const products = [mockProduct({ merchantId: 'merch-1' })]
    repository.findPopular.mockResolvedValue(products)
    repository.countAvailable.mockResolvedValue(1)
    const ratingSummary: MerchantRatingSummary = { averageRating: 4.3, reviewCount: 12, displayLabel: null }
    repository.findMerchantRatings.mockResolvedValue(new Map([['merch-1', ratingSummary]]))

    const result = await service.getPopular('nb-1', 10)

    expect(result.products[0]!.ratingSummary).toEqual(ratingSummary)
  })

  it('passes deduplicated merchant IDs to findMerchantRatings', async () => {
    const products = [
      mockProduct({ id: 'p1', merchantId: 'merch-1' }),
      mockProduct({ id: 'p2', merchantId: 'merch-1' }),
      mockProduct({ id: 'p3', merchantId: 'merch-2' }),
    ]
    repository.findPopular.mockResolvedValue(products)
    repository.countAvailable.mockResolvedValue(3)

    await service.getPopular('nb-1', 10)

    const calledIds: string[] = repository.findMerchantRatings.mock.calls[0]![0]
    expect(calledIds).toHaveLength(2)
    expect(calledIds).toContain('merch-1')
    expect(calledIds).toContain('merch-2')
  })

  it('leaves ratingSummary undefined when merchant has no ratings', async () => {
    const products = [mockProduct({ merchantId: 'merch-new' })]
    repository.findPopular.mockResolvedValue(products)
    repository.countAvailable.mockResolvedValue(1)
    repository.findMerchantRatings.mockResolvedValue(new Map())

    const result = await service.getPopular('nb-1', 10)

    expect(result.products[0]!.ratingSummary).toBeUndefined()
  })
})
