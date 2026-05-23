/**
 * RecipesService — Story 12.2: Recipe-to-Cart Bundles
 *
 * Handles:
 *   - Listing active recipes with estimated total price
 *   - Ingredient mapping with availability checks, 3-merchant cap, and substitutes
 */
import { Injectable } from '@nestjs/common'
import type {
  RecipeMappingResult,
  RecipeSummary,
  RecipesResponse,
  RecipeIngredientMatch,
  RecipeIngredientUnmapped,
  RecipeIngredientCapLimited,
} from '@hamama/shared-types'
import {
  ActiveDealRow,
  ProductMatchRow,
  RecipeIngredientRow,
  RecipesRepository,
} from './recipes.repository'

/** Maximum distinct merchants in a single cart (FR-03.3) */
const MAX_MERCHANTS = 3

/** Number of alternative products to return per matched ingredient */
const ALTERNATIVES_COUNT = 3

@Injectable()
export class RecipesService {
  constructor(private readonly recipesRepository: RecipesRepository) {}

  /**
   * AC1: List active recipes with estimated total price per neighborhood.
   */
  async listRecipes(neighborhoodId?: string): Promise<RecipesResponse> {
    const recipes = await this.recipesRepository.findActiveRecipes(neighborhoodId)

    const summaries: RecipeSummary[] = await Promise.all(
      recipes.map(async (recipe) => {
        let estimatedTotalPrice: number | null = null

        if (neighborhoodId) {
          estimatedTotalPrice = await this.estimateTotalPrice(
            recipe.ingredients,
            neighborhoodId,
          )
        }

        return {
          id: recipe.id,
          titleAr: recipe.titleAr,
          servings: recipe.servings,
          prepTimeMinutes: recipe.prepTimeMinutes,
          heroImageUrl: recipe.heroImageUrl,
          estimatedTotalPrice,
        }
      }),
    )

    return { recipes: summaries }
  }

  /**
   * AC2/AC3: Map recipe ingredients to available neighborhood products.
   * Enforces 3-merchant cap (FR-03.3).
   * Returns matched, unmapped, and capLimited groups.
   * Includes top-3 alternatives for each matched ingredient (no extra round trip).
   */
  async mapRecipe(
    recipeId: string,
    neighborhoodId: string,
  ): Promise<RecipeMappingResult> {
    const allRecipes = await this.recipesRepository.findActiveRecipes(neighborhoodId)
    const recipe = allRecipes.find((r) => r.id === recipeId)

    if (!recipe) {
      return { matched: [], unmapped: [], capLimited: [] }
    }

    const matched: RecipeIngredientMatch[] = []
    const unmapped: RecipeIngredientUnmapped[] = []
    const capLimited: RecipeIngredientCapLimited[] = []

    const selectedMerchants = new Set<string>()

    for (const ingredient of recipe.ingredients) {
      const result = await this.mapSingleIngredient(
        ingredient,
        neighborhoodId,
        selectedMerchants,
      )

      if (result.type === 'matched') {
        selectedMerchants.add(result.match.merchantId)
        matched.push(result.match)
      } else if (result.type === 'unmapped') {
        unmapped.push({ ingredientId: ingredient.id, nameAr: ingredient.nameAr, reason: result.reason })
      } else {
        capLimited.push({ ingredientId: ingredient.id, nameAr: ingredient.nameAr, reason: 'merchant_cap' })
      }
    }

    return { matched, unmapped, capLimited }
  }

  // ─── Private helpers ────────────────────────────────────────────

  private async estimateTotalPrice(
    ingredients: RecipeIngredientRow[],
    neighborhoodId: string,
  ): Promise<number | null> {
    let total = 0
    let hasAnyMatch = false

    for (const ingredient of ingredients) {
      if (ingredient.isOptional) continue

      let bestPrice: number | null = null

      // Try suggestedProductId first
      if (ingredient.suggestedProductId) {
        const product = await this.recipesRepository.findProductById(
          ingredient.suggestedProductId,
          neighborhoodId,
        )
        if (product) bestPrice = product.price
      }

      // Fallback: fuzzy match
      if (bestPrice === null) {
        const matches = await this.recipesRepository.fuzzyMatchProducts(
          neighborhoodId,
          ingredient.nameAr,
          1,
        )
        if (matches.length > 0) bestPrice = matches[0]!.price
      }

      if (bestPrice !== null) {
        total += bestPrice
        hasAnyMatch = true
      }
    }

    return hasAnyMatch ? total : null
  }

  private async mapSingleIngredient(
    ingredient: RecipeIngredientRow,
    neighborhoodId: string,
    selectedMerchants: Set<string>,
  ): Promise<
    | { type: 'matched'; match: RecipeIngredientMatch }
    | { type: 'unmapped'; reason: 'not_found' | 'unavailable' }
    | { type: 'cap_limited' }
  > {
    // Step 1: find best product (suggested → fuzzy fallback)
    const candidatesWithAlternatives = await this.findCandidates(
      ingredient,
      neighborhoodId,
    )

    if (candidatesWithAlternatives.length === 0) {
      return { type: 'unmapped', reason: 'not_found' }
    }

    // Step 2: prefer candidates whose merchant is already in the cart
    const preferred = candidatesWithAlternatives.find((c) =>
      selectedMerchants.has(c.merchantId),
    )
    const best = preferred ?? candidatesWithAlternatives[0]!

    // Step 3: enforce 3-merchant cap
    const isNewMerchant = !selectedMerchants.has(best.merchantId)
    if (isNewMerchant && selectedMerchants.size >= MAX_MERCHANTS) {
      return { type: 'cap_limited' }
    }

    // Step 4: flash deal price lookup
    const allCandidateIds = candidatesWithAlternatives.map((c) => c.id)
    const deals = await this.recipesRepository.findActiveDealsForProducts(allCandidateIds)
    const dealByProduct = new Map<string, ActiveDealRow>(
      deals.map((d) => [d.productId, d]),
    )

    const activeDeal = dealByProduct.get(best.id)

    const alternatives = candidatesWithAlternatives
      .filter((c) => c.id !== best.id)
      .slice(0, ALTERNATIVES_COUNT)
      .map((c) => {
        const altDeal = dealByProduct.get(c.id)
        return {
          productId: c.id,
          merchantId: c.merchantId,
          unitPrice: altDeal ? altDeal.dealPrice : c.price,
          productName: c.name,
          merchantName: c.merchantName,
        }
      })

    const match: RecipeIngredientMatch = {
      ingredientId: ingredient.id,
      ingredientNameAr: ingredient.nameAr,
      quantityLabelAr: ingredient.quantityLabelAr,
      productId: best.id,
      productName: best.name,
      merchantId: best.merchantId,
      merchantName: best.merchantName,
      unitPrice: best.price,
      ...(activeDeal ? { dealPrice: activeDeal.dealPrice } : {}),
      alternatives,
    }

    return { type: 'matched', match }
  }

  /**
   * Get ordered candidate products for an ingredient.
   * Priority:
   *   1. suggestedProductId (if available, in-neighborhood, active merchant, not flash-deal expired)
   *   2. fuzzy ILIKE match on nameAr, sorted by price ASC
   */
  private async findCandidates(
    ingredient: RecipeIngredientRow,
    neighborhoodId: string,
  ): Promise<ProductMatchRow[]> {
    const fuzzyLimit = ALTERNATIVES_COUNT + 4 // fetch extra so we have enough for alternatives

    // Try suggested product first
    if (ingredient.suggestedProductId) {
      const suggested = await this.recipesRepository.findProductById(
        ingredient.suggestedProductId,
        neighborhoodId,
      )

      if (suggested) {
        // Fetch fuzzy matches as alternatives (exclude the suggested product)
        const fuzzy = await this.recipesRepository.fuzzyMatchProducts(
          neighborhoodId,
          ingredient.nameAr,
          fuzzyLimit,
        )
        const others = fuzzy.filter((p) => p.id !== suggested.id)
        return [suggested, ...others]
      }
    }

    // Fuzzy fallback
    return this.recipesRepository.fuzzyMatchProducts(
      neighborhoodId,
      ingredient.nameAr,
      fuzzyLimit,
    )
  }
}
