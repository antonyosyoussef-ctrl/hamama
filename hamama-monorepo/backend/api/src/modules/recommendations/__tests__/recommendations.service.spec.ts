import { RecommendationsService } from '../recommendations.service'
import { RecommendationsRepository, type RecommendationProductRow } from '../recommendations.repository'
import type { ProductCategory } from '@hamama/shared-types'

const productRow = (overrides: Partial<RecommendationProductRow> = {}): RecommendationProductRow => ({
  id: 'prod-1',
  name: 'حليب طازج',
  category: 'dairy' as ProductCategory,
  price: 25,
  merchantId: 'merchant-1',
  merchantName: 'سوبر ماركت النور',
  merchantPhotoUrl: null,
  isAvailable: true,
  neighborhoodId: 'hood-1',
  ...overrides,
})

const flashDeal = (overrides: { id?: string; productId?: string; expiresAt?: Date } = {}) => ({
  id: 'deal-1',
  productId: 'prod-flash',
  discountPercent: 20,
  dealPrice: 8,
  expiresAt: new Date(Date.now() + 60_000),
  ...overrides,
})

describe('RecommendationsService', () => {
  let service: RecommendationsService
  let repository: jest.Mocked<RecommendationsRepository>

  beforeEach(() => {
    repository = {
      hasDeliveredOrders: jest.fn(),
      findPersonalizedCandidates: jest.fn(),
      findBestSellers: jest.fn(),
      findNewestAvailable: jest.fn(),
      findAvailableProductsByIds: jest.fn(),
      findActiveFlashDealsForNeighborhood: jest.fn(),
    } as unknown as jest.Mocked<RecommendationsRepository>

    service = new RecommendationsService(repository)
  })

  it('returns personalized recommendations from delivered order history', async () => {
    repository.hasDeliveredOrders.mockResolvedValue(true)
    repository.findActiveFlashDealsForNeighborhood.mockResolvedValue([])
    repository.findAvailableProductsByIds.mockResolvedValue([])
    repository.findPersonalizedCandidates.mockResolvedValue([
      { ...productRow({ id: 'prod-1', name: 'حليب' }), purchaseCount: 1, lastPurchasedAt: new Date(Date.now() - 10 * 86400_000) },
      { ...productRow({ id: 'prod-2', name: 'جبنة', merchantId: 'merchant-2' }), purchaseCount: 3, lastPurchasedAt: new Date() },
    ])

    const result = await service.getProductRecommendations('cust-1', 'hood-1', 10)

    expect(result.mode).toBe('personalized')
    expect(result.products[0]!.id).toBe('prod-2')
    expect(result.products[0]!.recommendationSource).toBe('purchase_history')
    expect(repository.findPersonalizedCandidates).toHaveBeenCalledWith('cust-1', 'hood-1', 20)
  })

  it('merges active flash deals and keeps only available neighborhood products', async () => {
    repository.hasDeliveredOrders.mockResolvedValue(true)
    repository.findActiveFlashDealsForNeighborhood.mockResolvedValue([flashDeal()])
    repository.findAvailableProductsByIds.mockResolvedValue([
      productRow({ id: 'prod-flash', name: 'عيش بلدي', merchantId: 'merchant-2', merchantName: 'ماركت الخير' }),
    ])
    repository.findPersonalizedCandidates.mockResolvedValue([])

    const result = await service.getProductRecommendations('cust-1', 'hood-1', 10)

    expect(repository.findAvailableProductsByIds).toHaveBeenCalledWith('hood-1', ['prod-flash'])
    expect(result.mode).toBe('personalized')
    expect(result.products[0]).toMatchObject({
      id: 'prod-flash',
      recommendationSource: 'flash_deal',
      flashDeal: { dealId: 'deal-1', discountPercent: 20, dealPrice: 8 },
    })
  })

  it('falls back to neighborhood best sellers when customer has no history', async () => {
    repository.hasDeliveredOrders.mockResolvedValue(false)
    repository.findActiveFlashDealsForNeighborhood.mockResolvedValue([])
    repository.findAvailableProductsByIds.mockResolvedValue([])
    repository.findBestSellers.mockResolvedValue([
      { ...productRow({ id: 'prod-best' }), orderCount: 7, lastOrderedAt: new Date() },
    ])

    const result = await service.getProductRecommendations('cust-new', 'hood-1', 10)

    expect(result.mode).toBe('fallback')
    expect(result.products[0]).toMatchObject({
      id: 'prod-best',
      recommendationSource: 'neighborhood_bestseller',
    })
    expect(repository.findNewestAvailable).not.toHaveBeenCalled()
  })

  it('uses newest available products if neighborhood has no order volume', async () => {
    repository.hasDeliveredOrders.mockResolvedValue(false)
    repository.findActiveFlashDealsForNeighborhood.mockResolvedValue([])
    repository.findAvailableProductsByIds.mockResolvedValue([])
    repository.findBestSellers.mockResolvedValue([])
    repository.findNewestAvailable.mockResolvedValue([
      productRow({ id: 'prod-new', name: 'زبادي' }),
    ])

    const result = await service.getProductRecommendations('cust-new', 'hood-1', 10)

    expect(repository.findNewestAvailable).toHaveBeenCalledWith('hood-1', 20)
    expect(result.mode).toBe('fallback')
    expect(result.products[0]!.id).toBe('prod-new')
  })

  it('deduplicates products and respects the requested limit deterministically', async () => {
    repository.hasDeliveredOrders.mockResolvedValue(true)
    repository.findActiveFlashDealsForNeighborhood.mockResolvedValue([flashDeal({ productId: 'prod-1' })])
    repository.findAvailableProductsByIds.mockResolvedValue([productRow({ id: 'prod-1', name: 'حليب' })])
    repository.findPersonalizedCandidates.mockResolvedValue([
      { ...productRow({ id: 'prod-1', name: 'حليب' }), purchaseCount: 1, lastPurchasedAt: new Date() },
      { ...productRow({ id: 'prod-2', name: 'جبنة', merchantId: 'merchant-2' }), purchaseCount: 1, lastPurchasedAt: new Date() },
      { ...productRow({ id: 'prod-3', name: 'زبادي', merchantId: 'merchant-3' }), purchaseCount: 1, lastPurchasedAt: new Date() },
    ])

    const result = await service.getProductRecommendations('cust-1', 'hood-1', 2)

    expect(result.products).toHaveLength(2)
    expect(new Set(result.products.map((product) => product.id)).size).toBe(2)
    expect(result.products[0]!.id).toBe('prod-1')
  })
})