import { ForbiddenException, NotFoundException } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { ProductsService } from '../products.service'
import { ProductsRepository } from '../products.repository'
import type { MerchantInventoryProduct } from '@hamama/shared-types'

const USER_UID = 'merchant-user-001'
const MERCHANT_ID = 'merchant-001'
const OTHER_MERCHANT_ID = 'merchant-002'
const PRODUCT_ID = 'product-001'

function makeInventoryProduct(
  overrides: Partial<MerchantInventoryProduct> = {},
): MerchantInventoryProduct {
  return {
    id: PRODUCT_ID,
    name: 'عيش بلدي',
    category: 'grocery',
    price: 5,
    isAvailable: true,
    neighborhoodId: 'neighborhood-001',
    photoUrl: null,
    updatedAt: '2026-04-25T10:00:00.000Z',
    ...overrides,
  }
}

describe('ProductsService — merchant inventory', () => {
  let service: ProductsService
  let repository: jest.Mocked<ProductsRepository>

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: ProductsRepository,
          useValue: {
            findMerchantByUserUid: jest.fn(),
            findMerchantInventory: jest.fn(),
            findProductOwner: jest.fn(),
            updateProductAvailability: jest.fn(),
          },
        },
      ],
    }).compile()

    service = module.get<ProductsService>(ProductsService)
    repository = module.get(ProductsRepository) as jest.Mocked<ProductsRepository>
    repository.findMerchantByUserUid.mockResolvedValue({ id: MERCHANT_ID })
  })

  it('lists products for the authenticated merchant', async () => {
    repository.findMerchantInventory.mockResolvedValue([makeInventoryProduct()])

    const result = await service.getMerchantInventory(USER_UID)

    expect(repository.findMerchantByUserUid).toHaveBeenCalledWith(USER_UID)
    expect(repository.findMerchantInventory).toHaveBeenCalledWith(MERCHANT_ID)
    expect(result.products).toHaveLength(1)
    expect(result.total).toBe(1)
  })

  it('hides a product owned by the merchant with one availability update', async () => {
    repository.findProductOwner.mockResolvedValue({ merchantId: MERCHANT_ID })
    repository.updateProductAvailability.mockResolvedValue({ id: PRODUCT_ID, isAvailable: false })

    const result = await service.updateMerchantProductAvailability(USER_UID, PRODUCT_ID, false)

    expect(repository.updateProductAvailability).toHaveBeenCalledWith(PRODUCT_ID, false)
    expect(result).toEqual({ productId: PRODUCT_ID, isAvailable: false })
  })

  it('restores a hidden product owned by the merchant', async () => {
    repository.findProductOwner.mockResolvedValue({ merchantId: MERCHANT_ID })
    repository.updateProductAvailability.mockResolvedValue({ id: PRODUCT_ID, isAvailable: true })

    const result = await service.updateMerchantProductAvailability(USER_UID, PRODUCT_ID, true)

    expect(repository.updateProductAvailability).toHaveBeenCalledWith(PRODUCT_ID, true)
    expect(result.isAvailable).toBe(true)
  })

  it('rejects updates for products owned by a different merchant', async () => {
    repository.findProductOwner.mockResolvedValue({ merchantId: OTHER_MERCHANT_ID })

    await expect(
      service.updateMerchantProductAvailability(USER_UID, PRODUCT_ID, false),
    ).rejects.toThrow(ForbiddenException)
    expect(repository.updateProductAvailability).not.toHaveBeenCalled()
  })

  it('throws PRODUCT_NOT_FOUND when the product does not exist', async () => {
    repository.findProductOwner.mockResolvedValue(null)

    await expect(
      service.updateMerchantProductAvailability(USER_UID, PRODUCT_ID, false),
    ).rejects.toThrow(NotFoundException)
    expect(repository.updateProductAvailability).not.toHaveBeenCalled()
  })

  it('throws MERCHANT_NOT_FOUND when the authenticated user has no merchant profile', async () => {
    repository.findMerchantByUserUid.mockResolvedValue(null)

    await expect(service.getMerchantInventory(USER_UID)).rejects.toThrow(NotFoundException)
  })
})