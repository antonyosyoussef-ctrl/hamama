/**
 * ProductsService — Story 3.3 AC5/AC7, Story 3.4 AC2/AC3
 *
 * Business logic for product queries.
 */
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { ProductsRepository } from './products.repository'
import type {
  MerchantInventoryResponse,
  MerchantRatingSummary,
  UpdateProductAvailabilityResponse,
} from '@hamama/shared-types'

type ProductRow = {
  id: string
  name: string
  category: string
  price: number
  merchantId: string
  merchantName: string
  merchantPhotoUrl: string | null
  isAvailable: boolean
  neighborhoodId: string
  ratingSummary?: MerchantRatingSummary
  /** Story 12.7 */
  fulfillmentSource?: 'merchant' | 'hamama_dark_store'
  darkStoreId?: string
  etaMinutes?: number
  darkStoreNameAr?: string
}

export interface PopularProductsResult {
  products: ProductRow[]
  total: number
}

export interface SearchProductsResult {
  products: ProductRow[]
  total: number
  query: string
}

export interface CategoryProductsResult {
  products: ProductRow[]
  total: number
  category: string
}

function attachMerchantRatings(
  products: ProductRow[],
  ratingsMap: Map<string, MerchantRatingSummary>,
): ProductRow[] {
  return products.map((product) => {
    const ratingSummary = ratingsMap.get(product.merchantId)
    return ratingSummary ? { ...product, ratingSummary } : product
  })
}

@Injectable()
export class ProductsService {
  constructor(private readonly productsRepository: ProductsRepository) {}

  /**
   * Get popular products for a neighborhood.
   * Returns empty array when no products exist (AC7 triggers empty state on client).
   */
  async getPopular(neighborhoodId: string, limit: number = 10): Promise<PopularProductsResult> {
    const [products, total] = await Promise.all([
      this.productsRepository.findPopular(neighborhoodId, limit),
      this.productsRepository.countAvailable(neighborhoodId),
    ])

    const merchantIds = [...new Set(products.map((p) => p.merchantId))]
    const ratingsMap = await this.productsRepository.findMerchantRatings(merchantIds)

    return {
      products: attachMerchantRatings(products, ratingsMap),
      total,
    }
  }

  /**
   * Search products by name within a neighborhood — Story 3.4.
   * Echoes query back for client confirmation.
   */
  async search(neighborhoodId: string, query: string, limit: number = 30): Promise<SearchProductsResult> {
    const trimmedQuery = query.trim()

    if (!trimmedQuery) {
      return { products: [], total: 0, query: '' }
    }

    const [products, total] = await Promise.all([
      this.productsRepository.search(neighborhoodId, trimmedQuery, limit),
      this.productsRepository.countSearch(neighborhoodId, trimmedQuery),
    ])

    const merchantIds = [...new Set(products.map((p) => p.merchantId))]
    const ratingsMap = await this.productsRepository.findMerchantRatings(merchantIds)

    return {
      products: attachMerchantRatings(products, ratingsMap),
      total,
      query: trimmedQuery,
    }
  }

  /**
   * Get products by category for a neighborhood — Story 3.5.
   * Echoes category back for client confirmation.
   */
  async getByCategory(neighborhoodId: string, category: string, limit: number = 30): Promise<CategoryProductsResult> {
    const [products, total] = await Promise.all([
      this.productsRepository.findByCategory(neighborhoodId, category, limit),
      this.productsRepository.countByCategory(neighborhoodId, category),
    ])

    const merchantIds = [...new Set(products.map((p) => p.merchantId))]
    const ratingsMap = await this.productsRepository.findMerchantRatings(merchantIds)

    return {
      products: attachMerchantRatings(products, ratingsMap),
      total,
      category,
    }
  }

  async getMerchantInventory(userUid: string): Promise<MerchantInventoryResponse> {
    const merchantId = await this.resolveMerchantId(userUid)
    const products = await this.productsRepository.findMerchantInventory(merchantId)

    return { products, total: products.length }
  }

  async updateMerchantProductAvailability(
    userUid: string,
    productId: string,
    isAvailable: boolean,
  ): Promise<UpdateProductAvailabilityResponse> {
    const merchantId = await this.resolveMerchantId(userUid)
    const product = await this.productsRepository.findProductOwner(productId)

    if (!product) {
      throw new NotFoundException({
        message: 'المنتج غير موجود',
        code: 'PRODUCT_NOT_FOUND',
      })
    }

    if (product.merchantId !== merchantId) {
      throw new ForbiddenException({
        message: 'Forbidden',
        code: 'FORBIDDEN',
      })
    }

    const updated = await this.productsRepository.updateProductAvailability(
      productId,
      isAvailable,
    )

    return { productId: updated.id, isAvailable: updated.isAvailable }
  }

  async createMerchantProduct(
    userUid: string,
    data: { name: string; price: number; category: string; photoUrl?: string | null },
  ) {
    const merchant = await this.productsRepository.findMerchantWithNeighborhood(userUid)
    if (!merchant) {
      throw new NotFoundException({ message: 'Merchant not found', code: 'MERCHANT_NOT_FOUND' })
    }
    return this.productsRepository.createProduct({
      merchantId: merchant.id,
      neighborhoodId: merchant.neighborhoodId,
      name: data.name,
      price: data.price,
      category: data.category,
      photoUrl: data.photoUrl,
    })
  }

  async updateMerchantProduct(
    userUid: string,
    productId: string,
    data: { name?: string; price?: number; category?: string; photoUrl?: string | null },
  ) {
    const merchantId = await this.resolveMerchantId(userUid)
    const product = await this.productsRepository.findProductOwner(productId)
    if (!product) {
      throw new NotFoundException({ message: 'المنتج غير موجود', code: 'PRODUCT_NOT_FOUND' })
    }
    if (product.merchantId !== merchantId) {
      throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' })
    }
    return this.productsRepository.updateProduct(productId, data)
  }

  async deleteMerchantProduct(userUid: string, productId: string): Promise<void> {
    const merchantId = await this.resolveMerchantId(userUid)
    const product = await this.productsRepository.findProductOwner(productId)
    if (!product) {
      throw new NotFoundException({ message: 'المنتج غير موجود', code: 'PRODUCT_NOT_FOUND' })
    }
    if (product.merchantId !== merchantId) {
      throw new ForbiddenException({ message: 'Forbidden', code: 'FORBIDDEN' })
    }
    await this.productsRepository.deleteProduct(productId)
  }

  private async resolveMerchantId(userUid: string): Promise<string> {
    const merchant = await this.productsRepository.findMerchantByUserUid(userUid)

    if (!merchant) {
      throw new NotFoundException({
        message: 'Merchant not found',
        code: 'MERCHANT_NOT_FOUND',
      })
    }

    return merchant.id
  }
}
