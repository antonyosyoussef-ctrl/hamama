/**
 * RecipesRepository — Story 12.2: Recipe-to-Cart Bundles
 *
 * Data access for recipes and ingredient mapping.
 * Visibility predicates mirror ProductsRepository.search() (Story 3.4).
 */
import { Injectable } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service'

export interface RecipeRow {
  id: string
  titleAr: string
  servings: number
  prepTimeMinutes: number
  heroImageUrl: string | null
}

export interface RecipeIngredientRow {
  id: string
  recipeId: string
  nameAr: string
  quantityLabelAr: string
  suggestedProductId: string | null
  isOptional: boolean
}

export interface ProductMatchRow {
  id: string
  name: string
  price: number
  merchantId: string
  merchantName: string
}

export interface ActiveDealRow {
  productId: string
  dealPrice: number
  expiresAt: Date
}

@Injectable()
export class RecipesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Fetch all active recipes (global + optional neighborhood filter).
   * Includes ingredients for each recipe.
   */
  async findActiveRecipes(neighborhoodId?: string): Promise<
    Array<RecipeRow & { ingredients: RecipeIngredientRow[] }>
  > {
    const recipes = await this.prisma.recipe.findMany({
      where: {
        isActive: true,
        ...(neighborhoodId
          ? { OR: [{ neighborhoodId: null }, { neighborhoodId }] }
          : { neighborhoodId: null }),
      },
      include: {
        ingredients: {
          orderBy: { isOptional: 'asc' },
        },
      },
      orderBy: { titleAr: 'asc' },
    })

    return recipes.map((r) => ({
      id: r.id,
      titleAr: r.titleAr,
      servings: r.servings,
      prepTimeMinutes: r.prepTimeMinutes,
      heroImageUrl: r.heroImageUrl,
      ingredients: r.ingredients.map((i) => ({
        id: i.id,
        recipeId: i.recipeId,
        nameAr: i.nameAr,
        quantityLabelAr: i.quantityLabelAr,
        suggestedProductId: i.suggestedProductId,
        isOptional: i.isOptional,
      })),
    }))
  }

  /**
   * Find a product by its ID within a neighborhood, checking availability.
   */
  async findProductById(
    productId: string,
    neighborhoodId: string,
  ): Promise<ProductMatchRow | null> {
    const product = await this.prisma.product.findFirst({
      where: {
        id: productId,
        neighborhoodId,
        isAvailable: true,
        merchant: { isActive: true },
      },
      select: {
        id: true,
        name: true,
        price: true,
        merchantId: true,
        merchant: { select: { name: true } },
      },
    })

    if (!product) return null

    return {
      id: product.id,
      name: product.name,
      price: Number(product.price),
      merchantId: product.merchantId,
      merchantName: product.merchant.name,
    }
  }

  /**
   * Fuzzy-match ingredient nameAr against products in a neighborhood using ILIKE.
   * Returns up to `limit` products sorted by price ascending.
   * Applies Story 3.4 visibility predicates: isAvailable + merchant.isActive.
   */
  async fuzzyMatchProducts(
    neighborhoodId: string,
    nameAr: string,
    limit: number,
  ): Promise<ProductMatchRow[]> {
    const pattern = `%${nameAr.trim()}%`

    const rows = await this.prisma.$queryRaw<
      Array<{ id: string; name: string; price: number; merchantId: string; merchantName: string }>
    >(Prisma.sql`
      SELECT
        p.id::text        AS "id",
        p.name            AS "name",
        p.price::float    AS "price",
        p.merchant_id::text AS "merchantId",
        m.name            AS "merchantName"
      FROM products p
      INNER JOIN merchants m ON m.id = p.merchant_id
      WHERE p.neighborhood_id = ${neighborhoodId}::uuid
        AND p.is_available = true
        AND m.is_active = true
        AND p.name ILIKE ${pattern}
      ORDER BY p.price ASC
      LIMIT ${limit}
    `)

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      price: Number(r.price),
      merchantId: r.merchantId,
      merchantName: r.merchantName,
    }))
  }

  /**
   * Find active flash deals for a list of product IDs.
   * Returns only deals that haven't expired.
   */
  async findActiveDealsForProducts(
    productIds: string[],
  ): Promise<ActiveDealRow[]> {
    if (productIds.length === 0) return []

    const deals = await this.prisma.flashDeal.findMany({
      where: {
        productId: { in: productIds },
        status: 'active',
        expiresAt: { gt: new Date() },
      },
      select: {
        productId: true,
        dealPrice: true,
        expiresAt: true,
      },
    })

    return deals.map((d) => ({
      productId: d.productId,
      dealPrice: Number(d.dealPrice),
      expiresAt: d.expiresAt,
    }))
  }
}
