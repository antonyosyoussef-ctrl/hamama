import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service'
import type { ProductCategory } from '@hamama/shared-types'

export interface RecommendationProductRow {
  id: string
  name: string
  category: ProductCategory
  price: number
  merchantId: string
  merchantName: string
  merchantPhotoUrl: string | null
  isAvailable: boolean
  neighborhoodId: string
}

export interface PersonalizedRecommendationRow extends RecommendationProductRow {
  purchaseCount: number
  lastPurchasedAt: Date
}

export interface BestSellerRecommendationRow extends RecommendationProductRow {
  orderCount: number
  lastOrderedAt: Date
}

export interface ActiveRecommendationFlashDeal {
  id: string
  productId: string
  discountPercent: number
  dealPrice: number
  expiresAt: Date
}

@Injectable()
export class RecommendationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async hasDeliveredOrders(customerId: string): Promise<boolean> {
    const count = await this.prisma.order.count({
      where: { customerId, status: 'delivered' },
    })
    return count > 0
  }

  async findPersonalizedCandidates(
    customerId: string,
    neighborhoodId: string,
    limit: number,
  ): Promise<PersonalizedRecommendationRow[]> {
    return this.prisma.$queryRaw<PersonalizedRecommendationRow[]>(Prisma.sql`
      SELECT
        p.id::text AS "id",
        p.name AS "name",
        p.category AS "category",
        p.price::float AS "price",
        p.merchant_id::text AS "merchantId",
        m.name AS "merchantName",
        NULL::text AS "merchantPhotoUrl",
        p.is_available AS "isAvailable",
        p.neighborhood_id::text AS "neighborhoodId",
        COUNT(oi.id)::int AS "purchaseCount",
        MAX(o.created_at) AS "lastPurchasedAt"
      FROM order_items oi
      INNER JOIN orders o ON o.id = oi.order_id
      INNER JOIN products p ON p.id = oi.product_id
      INNER JOIN merchants m ON m.id = p.merchant_id
      WHERE o.customer_id = ${customerId}::uuid
        AND o.status = 'delivered'
        AND p.neighborhood_id = ${neighborhoodId}::uuid
        AND p.is_available = true
        AND m.is_active = true
      GROUP BY p.id, p.name, p.category, p.price, p.merchant_id, m.name, p.is_available, p.neighborhood_id, p.created_at
      ORDER BY COUNT(oi.id) DESC, MAX(o.created_at) ASC, p.created_at DESC
      LIMIT ${limit}
    `)
  }

  async findBestSellers(
    neighborhoodId: string,
    limit: number,
  ): Promise<BestSellerRecommendationRow[]> {
    return this.prisma.$queryRaw<BestSellerRecommendationRow[]>(Prisma.sql`
      SELECT
        p.id::text AS "id",
        p.name AS "name",
        p.category AS "category",
        p.price::float AS "price",
        p.merchant_id::text AS "merchantId",
        m.name AS "merchantName",
        NULL::text AS "merchantPhotoUrl",
        p.is_available AS "isAvailable",
        p.neighborhood_id::text AS "neighborhoodId",
        COUNT(oi.id)::int AS "orderCount",
        MAX(o.created_at) AS "lastOrderedAt"
      FROM order_items oi
      INNER JOIN orders o ON o.id = oi.order_id
      INNER JOIN products p ON p.id = oi.product_id
      INNER JOIN merchants m ON m.id = p.merchant_id
      WHERE o.status = 'delivered'
        AND o.neighborhood_id = ${neighborhoodId}::uuid
        AND p.neighborhood_id = ${neighborhoodId}::uuid
        AND p.is_available = true
        AND m.is_active = true
      GROUP BY p.id, p.name, p.category, p.price, p.merchant_id, m.name, p.is_available, p.neighborhood_id, p.created_at
      ORDER BY COUNT(oi.id) DESC, MAX(o.created_at) DESC, p.created_at DESC
      LIMIT ${limit}
    `)
  }

  async findNewestAvailable(
    neighborhoodId: string,
    limit: number,
  ): Promise<RecommendationProductRow[]> {
    const products = await this.prisma.product.findMany({
      where: {
        neighborhoodId,
        isAvailable: true,
        merchant: { isActive: true },
      },
      include: { merchant: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    return products.map((product) => this.mapProduct(product))
  }

  async findAvailableProductsByIds(
    neighborhoodId: string,
    productIds: string[],
  ): Promise<RecommendationProductRow[]> {
    if (productIds.length === 0) return []

    const products = await this.prisma.product.findMany({
      where: {
        id: { in: productIds },
        neighborhoodId,
        isAvailable: true,
        merchant: { isActive: true },
      },
      include: { merchant: { select: { name: true } } },
    })

    return products.map((product) => this.mapProduct(product))
  }

  async findActiveFlashDealsForNeighborhood(neighborhoodId: string): Promise<ActiveRecommendationFlashDeal[]> {
    const deals = await this.prisma.flashDeal.findMany({
      where: {
        status: 'active',
        expiresAt: { gt: new Date() },
        merchant: { neighborhoodId, isActive: true },
        product: { neighborhoodId, isAvailable: true },
      },
      select: {
        id: true,
        productId: true,
        discountPercent: true,
        dealPrice: true,
        expiresAt: true,
      },
      orderBy: { createdAt: 'desc' },
    })

    return deals.map((deal) => ({
      id: deal.id,
      productId: deal.productId,
      discountPercent: deal.discountPercent,
      dealPrice: deal.dealPrice.toNumber(),
      expiresAt: deal.expiresAt,
    }))
  }

  private mapProduct(product: {
    id: string
    name: string
    category: string
    price: { toNumber: () => number } | number
    merchantId: string
    merchant: { name: string }
    isAvailable: boolean
    neighborhoodId: string
  }): RecommendationProductRow {
    return {
      id: product.id,
      name: product.name,
      category: product.category as ProductCategory,
      price: typeof product.price === 'number' ? product.price : product.price.toNumber(),
      merchantId: product.merchantId,
      merchantName: product.merchant.name,
      merchantPhotoUrl: null,
      isAvailable: product.isAvailable,
      neighborhoodId: product.neighborhoodId,
    }
  }

  /**
   * Story 12.7: Fetch dark-store products available in a neighborhood.
   * Used when no eligible merchant products are returned.
   */
  async findDarkStoreAvailableProducts(
    neighborhoodId: string,
    limit: number,
    excludeProductIds: string[] = [],
  ): Promise<(RecommendationProductRow & { darkStoreId: string; etaMinutes: number; darkStoreNameAr: string })[]> {
    return this.prisma.$queryRaw<(RecommendationProductRow & { darkStoreId: string; etaMinutes: number; darkStoreNameAr: string })[]>(Prisma.sql`
      SELECT
        p.id::text AS "id",
        p.name AS "name",
        p.category AS "category",
        p.price::float AS "price",
        ds.synthetic_merchant_id::text AS "merchantId",
        m.name AS "merchantName",
        NULL::text AS "merchantPhotoUrl",
        true AS "isAvailable",
        p.neighborhood_id::text AS "neighborhoodId",
        ds.id::text AS "darkStoreId",
        dsi.eta_minutes AS "etaMinutes",
        ds.name_ar AS "darkStoreNameAr"
      FROM dark_store_inventory dsi
      INNER JOIN products p ON p.id = dsi.product_id
      INNER JOIN dark_stores ds ON ds.id = dsi.dark_store_id AND ds.is_active = true
      INNER JOIN dark_store_neighborhoods dsn ON dsn.dark_store_id = ds.id
        AND dsn.neighborhood_id = ${neighborhoodId}::uuid
      INNER JOIN merchants m ON m.id = ds.synthetic_merchant_id
      WHERE dsi.is_available = true
        AND (${excludeProductIds.length} = 0 OR p.id::text != ALL(${excludeProductIds}))
      ORDER BY p.created_at DESC
      LIMIT ${limit}
    `)
  }
}