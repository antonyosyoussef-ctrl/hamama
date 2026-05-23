/**
 * ProductsRepository — Story 3.3 AC5
 *
 * Data access layer for products.
 * Uses Prisma to query products filtered by neighborhood with active merchants.
 */
import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service'
import type { MerchantInventoryProduct, MerchantRatingSummary } from '@hamama/shared-types'

/** Minimum number of ratings required before showing a numeric average (AC3). */
const LOW_SAMPLE_THRESHOLD = 5

export interface PopularProductRow {
  id: string
  name: string
  category: string
  price: number
  merchantId: string
  merchantName: string
  merchantPhotoUrl: string | null
  isAvailable: boolean
  neighborhoodId: string
  /** Story 12.7: present only for dark-store results */
  fulfillmentSource?: 'merchant' | 'hamama_dark_store'
  darkStoreId?: string
  etaMinutes?: number
  darkStoreNameAr?: string
}

@Injectable()
export class ProductsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findMerchantByUserUid(userUid: string): Promise<{ id: string } | null> {
    return this.prisma.merchant.findFirst({
      where: { user: { id: userUid } },
      select: { id: true },
    })
  }

  async findMerchantInventory(merchantId: string): Promise<MerchantInventoryProduct[]> {
    const products = await this.prisma.product.findMany({
      where: { merchantId },
      orderBy: [
        { isAvailable: 'desc' },
        { updatedAt: 'desc' },
      ],
      select: {
        id: true,
        name: true,
        category: true,
        price: true,
        isAvailable: true,
        neighborhoodId: true,
        photoUrl: true,
        updatedAt: true,
      },
    })

    return products.map((product) => ({
      id: product.id,
      name: product.name,
      category: product.category,
      price: Number(product.price),
      isAvailable: product.isAvailable,
      neighborhoodId: product.neighborhoodId,
      photoUrl: product.photoUrl ?? null,
      updatedAt: product.updatedAt.toISOString(),
    }))
  }

  async findProductOwner(productId: string): Promise<{ merchantId: string } | null> {
    return this.prisma.product.findUnique({
      where: { id: productId },
      select: { merchantId: true },
    })
  }

  async updateProductAvailability(
    productId: string,
    isAvailable: boolean,
  ): Promise<{ id: string; isAvailable: boolean }> {
    return this.prisma.product.update({
      where: { id: productId },
      data: { isAvailable },
      select: { id: true, isAvailable: true },
    })
  }

  async findMerchantWithNeighborhood(
    userUid: string,
  ): Promise<{ id: string; neighborhoodId: string } | null> {
    return this.prisma.merchant.findFirst({
      where: { user: { id: userUid } },
      select: { id: true, neighborhoodId: true },
    })
  }

  async createProduct(data: {
    merchantId: string
    neighborhoodId: string
    name: string
    price: number
    category: string
    photoUrl?: string | null
  }): Promise<MerchantInventoryProduct> {
    const product = await this.prisma.product.create({
      data: {
        merchantId: data.merchantId,
        neighborhoodId: data.neighborhoodId,
        name: data.name,
        price: data.price,
        category: data.category,
        photoUrl: data.photoUrl ?? null,
        isAvailable: true,
      },
      select: {
        id: true,
        name: true,
        category: true,
        price: true,
        isAvailable: true,
        neighborhoodId: true,
        photoUrl: true,
        updatedAt: true,
      },
    })
    return {
      id: product.id,
      name: product.name,
      category: product.category,
      price: Number(product.price),
      isAvailable: product.isAvailable,
      neighborhoodId: product.neighborhoodId,
      photoUrl: product.photoUrl ?? null,
      updatedAt: product.updatedAt.toISOString(),
    }
  }

  async updateProduct(
    productId: string,
    data: { name?: string; price?: number; category?: string; photoUrl?: string | null },
  ): Promise<MerchantInventoryProduct> {
    const product = await this.prisma.product.update({
      where: { id: productId },
      data,
      select: {
        id: true,
        name: true,
        category: true,
        price: true,
        isAvailable: true,
        neighborhoodId: true,
        photoUrl: true,
        updatedAt: true,
      },
    })
    return {
      id: product.id,
      name: product.name,
      category: product.category,
      price: Number(product.price),
      isAvailable: product.isAvailable,
      neighborhoodId: product.neighborhoodId,
      photoUrl: product.photoUrl ?? null,
      updatedAt: product.updatedAt.toISOString(),
    }
  }

  async deleteProduct(productId: string): Promise<void> {
    await this.prisma.product.delete({ where: { id: productId } })
  }

  /**
   * Fetch popular products for a neighborhood.
   * MVP: sorted by newest available (true popularity deferred).
   * Filters: available products + active merchants only.
   */
  async findPopular(neighborhoodId: string, limit: number): Promise<PopularProductRow[]> {
    const products = await this.prisma.product.findMany({
      where: {
        neighborhoodId,
        isAvailable: true,
        merchant: { isActive: true },
      },
      include: {
        merchant: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    return products.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      price: Number(p.price),
      merchantId: p.merchantId,
      merchantName: p.merchant.name,
      merchantPhotoUrl: null, // Photo URL deferred — no merchant photo column yet
      isAvailable: p.isAvailable,
      neighborhoodId: p.neighborhoodId,
    }))
  }

  /**
   * Count total available products in a neighborhood (for pagination metadata).
   */
  async countAvailable(neighborhoodId: string): Promise<number> {
    return this.prisma.product.count({
      where: {
        neighborhoodId,
        isAvailable: true,
        merchant: { isActive: true },
      },
    })
  }

  /**
   * Search products by name within a neighborhood — Story 3.4 AC2/AC3.
   * Story 12.7: Falls back to dark-store inventory for products not found at
   *             any eligible merchant. Merchant products always take precedence.
   *
   * Uses parameterized SQL for ILIKE behavior and relevance ordering.
   * Only returns available products from active merchants.
   */
  async search(neighborhoodId: string, query: string, limit: number): Promise<PopularProductRow[]> {
    const trimmedQuery = query.trim()
    if (!trimmedQuery) return []

    const containsPattern = `%${trimmedQuery}%`
    const prefixPattern = `${trimmedQuery}%`

    const merchantProducts = await this.prisma.$queryRaw<PopularProductRow[]>(Prisma.sql`
      SELECT
        p.id::text AS "id",
        p.name AS "name",
        p.category AS "category",
        p.price::float AS "price",
        p.merchant_id::text AS "merchantId",
        m.name AS "merchantName",
        NULL::text AS "merchantPhotoUrl",
        p.is_available AS "isAvailable",
        p.neighborhood_id::text AS "neighborhoodId"
      FROM products p
      INNER JOIN merchants m ON m.id = p.merchant_id
      WHERE p.neighborhood_id = ${neighborhoodId}::uuid
        AND p.is_available = true
        AND m.is_active = true
        AND m.is_hamama_operated = false
        AND p.name ILIKE ${containsPattern}
      ORDER BY
        CASE WHEN p.name ILIKE ${prefixPattern} THEN 0 ELSE 1 END,
        p.created_at DESC
      LIMIT ${limit}
    `)

    const results: PopularProductRow[] = merchantProducts.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      price: Number(p.price),
      merchantId: p.merchantId,
      merchantName: p.merchantName,
      merchantPhotoUrl: p.merchantPhotoUrl,
      isAvailable: p.isAvailable,
      neighborhoodId: p.neighborhoodId,
    }))

    // Story 12.7: If we haven't filled the limit yet, look for dark-store products.
    // Exclude products already covered by a merchant result (by productId).
    if (results.length < limit) {
      const merchantProductIds = new Set(results.map((r) => r.id))
      const remaining = limit - results.length

      const darkStoreProducts = await this.prisma.$queryRaw<(PopularProductRow & {
        darkStoreId: string
        etaMinutes: number
        darkStoreNameAr: string
        syntheticMerchantId: string
      })[]>(Prisma.sql`
        SELECT
          p.id::text AS "id",
          p.name AS "name",
          p.category AS "category",
          p.price::float AS "price",
          m.id::text AS "merchantId",
          m.name AS "merchantName",
          NULL::text AS "merchantPhotoUrl",
          true AS "isAvailable",
          p.neighborhood_id::text AS "neighborhoodId",
          ds.id::text AS "darkStoreId",
          dsi.eta_minutes AS "etaMinutes",
          ds.name_ar AS "darkStoreNameAr",
          ds.synthetic_merchant_id::text AS "syntheticMerchantId"
        FROM products p
        INNER JOIN dark_store_inventory dsi ON dsi.product_id = p.id AND dsi.is_available = true
        INNER JOIN dark_stores ds ON ds.id = dsi.dark_store_id AND ds.is_active = true
        INNER JOIN dark_store_neighborhoods dsn ON dsn.dark_store_id = ds.id AND dsn.neighborhood_id = ${neighborhoodId}::uuid
        INNER JOIN merchants m ON m.id = ds.synthetic_merchant_id
        WHERE p.name ILIKE ${containsPattern}
        ORDER BY
          CASE WHEN p.name ILIKE ${prefixPattern} THEN 0 ELSE 1 END,
          p.created_at DESC
        LIMIT ${remaining}
      `)

      for (const dp of darkStoreProducts) {
        if (!merchantProductIds.has(dp.id)) {
          results.push({
            id: dp.id,
            name: dp.name,
            category: dp.category,
            price: Number(dp.price),
            merchantId: dp.syntheticMerchantId ?? dp.merchantId,
            merchantName: dp.merchantName,
            merchantPhotoUrl: null,
            isAvailable: true,
            neighborhoodId: dp.neighborhoodId,
            fulfillmentSource: 'hamama_dark_store',
            darkStoreId: dp.darkStoreId,
            etaMinutes: dp.etaMinutes,
            darkStoreNameAr: dp.darkStoreNameAr,
          })
        }
      }
    }

    return results
  }

  /**
   * Count products matching a search query in a neighborhood.
   */
  async countSearch(neighborhoodId: string, query: string): Promise<number> {
    const trimmedQuery = query.trim()
    if (!trimmedQuery) return 0

    return this.prisma.product.count({
      where: {
        neighborhoodId,
        isAvailable: true,
        merchant: { isActive: true },
        name: { contains: trimmedQuery, mode: 'insensitive' },
      },
    })
  }

  /**
   * Fetch products by category for a neighborhood — Story 3.5 AC2/AC4.
   * Filters: available products + active merchants + matching category.
   * MVP: sorted by newest (proximity sorting deferred).
   */
  async findByCategory(neighborhoodId: string, category: string, limit: number): Promise<PopularProductRow[]> {
    const products = await this.prisma.product.findMany({
      where: {
        neighborhoodId,
        isAvailable: true,
        merchant: { isActive: true },
        category,
      },
      include: {
        merchant: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    return products.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      price: Number(p.price),
      merchantId: p.merchantId,
      merchantName: p.merchant.name,
      merchantPhotoUrl: null,
      isAvailable: p.isAvailable,
      neighborhoodId: p.neighborhoodId,
    }))
  }

  /**
   * Count products in a category within a neighborhood — Story 3.5.
   */
  async countByCategory(neighborhoodId: string, category: string): Promise<number> {
    return this.prisma.product.count({
      where: {
        neighborhoodId,
        isAvailable: true,
        merchant: { isActive: true },
        category,
      },
    })
  }

  /**
   * Batch-fetch merchant rating aggregates for a set of merchant IDs.
   * Story 7.6 AC2/AC5: sourced from delivered-order ratings via order_items.
   * Returns a Map of merchantId → MerchantRatingSummary (absent = no ratings yet).
   * Single query — avoids N+1 on product list pages.
   */
  async findMerchantRatings(merchantIds: string[]): Promise<Map<string, MerchantRatingSummary>> {
    if (merchantIds.length === 0) return new Map()

    const rows = await this.prisma.$queryRaw<
      Array<{ merchantId: string; reviewCount: bigint; averageRating: number | null }>
    >(Prisma.sql`
      SELECT
        oi.merchant_id::text AS "merchantId",
        COUNT(DISTINCT r.id)    AS "reviewCount",
        ROUND(AVG(r.value)::numeric, 1)::float AS "averageRating"
      FROM order_ratings r
      JOIN orders o        ON o.id = r.order_id
      JOIN order_items oi   ON oi.order_id = o.id
      WHERE o.status = 'delivered'
        AND oi.merchant_id::text = ANY(${merchantIds})
      GROUP BY oi.merchant_id
    `)

    return new Map(
      rows.map((row) => {
        const count = Number(row.reviewCount)
        const hasSufficientSample = count >= LOW_SAMPLE_THRESHOLD
        return [
          row.merchantId,
          {
            reviewCount: count,
            averageRating: hasSufficientSample ? row.averageRating : null,
            displayLabel: hasSufficientSample ? null : 'تقييم جديد',
          } satisfies MerchantRatingSummary,
        ]
      }),
    )
  }
}
