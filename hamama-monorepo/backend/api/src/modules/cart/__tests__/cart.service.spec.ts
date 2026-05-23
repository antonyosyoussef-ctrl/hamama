/**
 * CartService unit tests — Story 3.6 AC6
 *
 * Tests cart validation logic: availability checks, merchant status,
 * neighborhood filtering, empty carts, and mixed scenarios.
 */
import { Test, TestingModule } from '@nestjs/testing'
import { CartService } from '../cart.service'
import { PrismaService } from '../../../prisma/prisma.service'

describe('CartService', () => {
  let service: CartService
  let prisma: { product: { findMany: jest.Mock } }

  beforeEach(async () => {
    prisma = {
      product: {
        findMany: jest.fn(),
      },
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile()

    service = module.get<CartService>(CartService)
  })

  it('returns valid=true when all items are available', async () => {
    prisma.product.findMany.mockResolvedValue([
      {
        id: 'prod-1',
        name: 'حليب طازج',
        isAvailable: true,
        merchantId: 'merch-1',
        neighborhoodId: 'nb-1',
        merchant: { id: 'merch-1', isActive: true },
      },
      {
        id: 'prod-2',
        name: 'جبنة بيضاء',
        isAvailable: true,
        merchantId: 'merch-1',
        neighborhoodId: 'nb-1',
        merchant: { id: 'merch-1', isActive: true },
      },
    ])

    const result = await service.validateCart({
      items: [
        { productId: 'prod-1', merchantId: 'merch-1', quantity: 2 },
        { productId: 'prod-2', merchantId: 'merch-1', quantity: 1 },
      ],
      neighborhoodId: 'nb-1',
    })

    expect(result.valid).toBe(true)
    expect(result.unavailableItems).toHaveLength(0)
  })

  it('returns valid=false when one item is out of stock', async () => {
    prisma.product.findMany.mockResolvedValue([
      {
        id: 'prod-1',
        name: 'حليب طازج',
        isAvailable: false,
        merchantId: 'merch-1',
        neighborhoodId: 'nb-1',
        merchant: { id: 'merch-1', isActive: true },
      },
    ])

    const result = await service.validateCart({
      items: [{ productId: 'prod-1', merchantId: 'merch-1', quantity: 1 }],
      neighborhoodId: 'nb-1',
    })

    expect(result.valid).toBe(false)
    expect(result.unavailableItems).toHaveLength(1)
    expect(result.unavailableItems[0]).toEqual({
      productId: 'prod-1',
      productName: 'حليب طازج',
      reason: 'out_of_stock',
    })
  })

  it('returns valid=false when merchant is inactive', async () => {
    prisma.product.findMany.mockResolvedValue([
      {
        id: 'prod-1',
        name: 'بانادول',
        isAvailable: true,
        merchantId: 'merch-2',
        neighborhoodId: 'nb-1',
        merchant: { id: 'merch-2', isActive: false },
      },
    ])

    const result = await service.validateCart({
      items: [{ productId: 'prod-1', merchantId: 'merch-2', quantity: 1 }],
      neighborhoodId: 'nb-1',
    })

    expect(result.valid).toBe(false)
    expect(result.unavailableItems).toHaveLength(1)
    expect(result.unavailableItems[0]).toEqual({
      productId: 'prod-1',
      productName: 'بانادول',
      reason: 'merchant_inactive',
    })
  })

  it('handles mixed availability — some available, some not', async () => {
    prisma.product.findMany.mockResolvedValue([
      {
        id: 'prod-1',
        name: 'حليب طازج',
        isAvailable: true,
        merchantId: 'merch-1',
        neighborhoodId: 'nb-1',
        merchant: { id: 'merch-1', isActive: true },
      },
      {
        id: 'prod-2',
        name: 'جبنة بيضاء',
        isAvailable: false,
        merchantId: 'merch-1',
        neighborhoodId: 'nb-1',
        merchant: { id: 'merch-1', isActive: true },
      },
      {
        id: 'prod-3',
        name: 'بانادول',
        isAvailable: true,
        merchantId: 'merch-2',
        neighborhoodId: 'nb-1',
        merchant: { id: 'merch-2', isActive: false },
      },
    ])

    const result = await service.validateCart({
      items: [
        { productId: 'prod-1', merchantId: 'merch-1', quantity: 1 },
        { productId: 'prod-2', merchantId: 'merch-1', quantity: 1 },
        { productId: 'prod-3', merchantId: 'merch-2', quantity: 1 },
      ],
      neighborhoodId: 'nb-1',
    })

    expect(result.valid).toBe(false)
    expect(result.unavailableItems).toHaveLength(2)
    expect(result.unavailableItems.map((i) => i.productId)).toEqual(['prod-2', 'prod-3'])
  })

  it('returns valid=true for empty items array', async () => {
    const result = await service.validateCart({
      items: [],
      neighborhoodId: 'nb-1',
    })

    expect(result.valid).toBe(true)
    expect(result.unavailableItems).toHaveLength(0)
    expect(prisma.product.findMany).not.toHaveBeenCalled()
  })

  it('filters by neighborhoodId — no cross-zone leakage', async () => {
    // Product exists but in a different neighborhood → not found → out_of_stock
    prisma.product.findMany.mockResolvedValue([])

    const result = await service.validateCart({
      items: [{ productId: 'prod-1', merchantId: 'merch-1', quantity: 1 }],
      neighborhoodId: 'nb-999',
    })

    expect(result.valid).toBe(false)
    expect(result.unavailableItems).toHaveLength(1)
    expect(result.unavailableItems[0]!.reason).toBe('out_of_stock')

    // Verify neighborhoodId was passed to query
    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          neighborhoodId: 'nb-999',
        }),
      }),
    )
  })
})
