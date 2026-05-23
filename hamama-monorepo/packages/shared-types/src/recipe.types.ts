/**
 * Recipe Types — Story 12.2: Recipe-to-Cart Bundles
 *
 * Shared contract between backend and customer app.
 */

// ─── Recipe catalog ───────────────────────────────────────────────────────────

export interface RecipeSummary {
  id: string
  titleAr: string
  servings: number
  prepTimeMinutes: number
  heroImageUrl: string | null
  /** Server-computed estimated total price in EGP based on cheapest neighborhood products */
  estimatedTotalPrice: number | null
}

export interface RecipeIngredient {
  id: string
  recipeId: string
  nameAr: string
  quantityLabelAr: string // e.g., "كيلو", "علبة", "٢ حبة"
  suggestedProductId: string | null
  isOptional: boolean
}

export interface RecipesResponse {
  recipes: RecipeSummary[]
}

// ─── Ingredient mapping ───────────────────────────────────────────────────────

export interface RecipeIngredientAlternative {
  productId: string
  merchantId: string
  unitPrice: number
  productName: string
  merchantName: string
}

export interface RecipeIngredientMatch {
  ingredientId: string
  ingredientNameAr: string
  quantityLabelAr: string
  productId: string
  productName: string
  merchantId: string
  merchantName: string
  unitPrice: number
  /** Active flash deal price — shown instead of unitPrice when present */
  dealPrice?: number
  /** Up to 3 substitute products available in the same neighborhood */
  alternatives: RecipeIngredientAlternative[]
}

export interface RecipeIngredientUnmapped {
  ingredientId: string
  nameAr: string
  reason: 'not_found' | 'unavailable'
}

export interface RecipeIngredientCapLimited {
  ingredientId: string
  nameAr: string
  reason: 'merchant_cap'
}

export interface RecipeMappingResult {
  matched: RecipeIngredientMatch[]
  unmapped: RecipeIngredientUnmapped[]
  capLimited: RecipeIngredientCapLimited[]
}

export interface RecipeMappingRequest {
  neighborhoodId: string
}
