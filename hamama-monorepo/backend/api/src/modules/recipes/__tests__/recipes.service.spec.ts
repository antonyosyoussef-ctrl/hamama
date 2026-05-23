/**
 * RecipesService unit tests — Story 12.2: Recipe-to-Cart Bundles
 *
 * AC1: List recipes with estimated total price
 * AC2: Ingredient mapping (suggestedProductId preferred, fuzzy fallback, alternatives)
 * AC3: 3-merchant cap routing into capLimited
 */
import { RecipesService } from '../recipes.service'
import {
  RecipesRepository,
  type ProductMatchRow,
  type RecipeIngredientRow,
} from '../recipes.repository'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeIngredient(
  overrides: Partial<RecipeIngredientRow> = {},
): RecipeIngredientRow {
  return {
    id: 'ingr-1',
    recipeId: 'recipe-1',
    nameAr: 'طماطم',
    quantityLabelAr: '٣ حبات',
    suggestedProductId: null,
    isOptional: false,
    ...overrides,
  }
}

function makeProduct(overrides: Partial<ProductMatchRow> = {}): ProductMatchRow {
  return {
    id: 'prod-1',
    name: 'طماطم طازجة',
    price: 10,
    merchantId: 'merchant-1',
    merchantName: 'سوبر ماركت',
    ...overrides,
  }
}

function makeRecipe(ingredients: RecipeIngredientRow[]) {
  return [
    {
      id: 'recipe-1',
      titleAr: 'كشري',
      servings: 4,
      prepTimeMinutes: 40,
      heroImageUrl: null,
      ingredients,
    },
  ]
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('RecipesService', () => {
  let service: RecipesService
  let repo: jest.Mocked<RecipesRepository>

  beforeEach(() => {
    repo = {
      findActiveRecipes: jest.fn(),
      findProductById: jest.fn(),
      fuzzyMatchProducts: jest.fn(),
      findActiveDealsForProducts: jest.fn(),
    } as unknown as jest.Mocked<RecipesRepository>

    service = new RecipesService(repo)
  })

  // ── Task 4: suggestedProductId preferred ──────────────────────────────────

  it('prefers suggestedProductId over fuzzy match', async () => {
    const ingredient = makeIngredient({ suggestedProductId: 'prod-suggested' })
    const suggested = makeProduct({ id: 'prod-suggested', name: 'طماطم كيلو', merchantId: 'merchant-A' })
    const fuzzyProduct = makeProduct({ id: 'prod-fuzzy', name: 'طماطم حبة', merchantId: 'merchant-B' })

    repo.findActiveRecipes.mockResolvedValue(makeRecipe([ingredient]))
    repo.findProductById.mockResolvedValue(suggested)
    repo.fuzzyMatchProducts.mockResolvedValue([fuzzyProduct])
    repo.findActiveDealsForProducts.mockResolvedValue([])

    const result = await service.mapRecipe('recipe-1', 'hood-1')

    expect(result.matched).toHaveLength(1)
    expect(result.matched[0]!.productId).toBe('prod-suggested')
    expect(result.unmapped).toHaveLength(0)
    expect(result.capLimited).toHaveLength(0)
  })

  // ── Task 4: fuzzy fallback ────────────────────────────────────────────────

  it('falls back to fuzzy match when suggestedProductId is null', async () => {
    const ingredient = makeIngredient({ suggestedProductId: null })
    const fuzzyProduct = makeProduct({ id: 'prod-fuzzy', name: 'طماطم حبة' })

    repo.findActiveRecipes.mockResolvedValue(makeRecipe([ingredient]))
    repo.findProductById.mockResolvedValue(null)
    repo.fuzzyMatchProducts.mockResolvedValue([fuzzyProduct])
    repo.findActiveDealsForProducts.mockResolvedValue([])

    const result = await service.mapRecipe('recipe-1', 'hood-1')

    expect(result.matched[0]!.productId).toBe('prod-fuzzy')
    expect(repo.fuzzyMatchProducts).toHaveBeenCalledWith('hood-1', 'طماطم', expect.any(Number))
  })

  // ── Task 4: not_found when no fuzzy results ───────────────────────────────

  it('puts ingredient in unmapped when no product found', async () => {
    const ingredient = makeIngredient({ suggestedProductId: null, nameAr: 'زعفران نادر' })

    repo.findActiveRecipes.mockResolvedValue(makeRecipe([ingredient]))
    repo.findProductById.mockResolvedValue(null)
    repo.fuzzyMatchProducts.mockResolvedValue([])
    repo.findActiveDealsForProducts.mockResolvedValue([])

    const result = await service.mapRecipe('recipe-1', 'hood-1')

    expect(result.matched).toHaveLength(0)
    expect(result.unmapped).toHaveLength(1)
    expect(result.unmapped[0]!.reason).toBe('not_found')
  })

  // ── Task 4: 3-merchant cap routing ───────────────────────────────────────

  it('places ingredient in capLimited when 4th merchant would be required', async () => {
    // 3 ingredients from 3 different merchants (filling the cap)
    // 4th ingredient from a 4th merchant → cap limited
    const ingredients = [
      makeIngredient({ id: 'ingr-1', nameAr: 'أ' }),
      makeIngredient({ id: 'ingr-2', nameAr: 'ب' }),
      makeIngredient({ id: 'ingr-3', nameAr: 'ج' }),
      makeIngredient({ id: 'ingr-4', nameAr: 'د' }),
    ]

    repo.findActiveRecipes.mockResolvedValue(makeRecipe(ingredients))
    repo.findProductById.mockResolvedValue(null)
    repo.findActiveDealsForProducts.mockResolvedValue([])

    // Each ingredient maps to a different merchant
    repo.fuzzyMatchProducts
      .mockResolvedValueOnce([makeProduct({ id: 'p1', merchantId: 'merchant-1' })])
      .mockResolvedValueOnce([makeProduct({ id: 'p2', merchantId: 'merchant-2' })])
      .mockResolvedValueOnce([makeProduct({ id: 'p3', merchantId: 'merchant-3' })])
      .mockResolvedValueOnce([makeProduct({ id: 'p4', merchantId: 'merchant-4' })])

    const result = await service.mapRecipe('recipe-1', 'hood-1')

    expect(result.matched).toHaveLength(3)
    expect(result.capLimited).toHaveLength(1)
    expect(result.capLimited[0]!.ingredientId).toBe('ingr-4')
    expect(result.capLimited[0]!.reason).toBe('merchant_cap')
  })

  // ── Task 4: prefers already-selected merchant ─────────────────────────────

  it('prefers ingredient candidates from already-selected merchants', async () => {
    const ingredients = [
      makeIngredient({ id: 'ingr-1', nameAr: 'أ' }),
      makeIngredient({ id: 'ingr-2', nameAr: 'ب' }),
    ]

    repo.findActiveRecipes.mockResolvedValue(makeRecipe(ingredients))
    repo.findProductById.mockResolvedValue(null)
    repo.findActiveDealsForProducts.mockResolvedValue([])

    // ingr-1 maps to merchant-1 (first, cheapest)
    // ingr-2 could come from merchant-2 or merchant-1; merchant-1 listed 2nd (more expensive) 
    // but should be preferred as already-selected
    repo.fuzzyMatchProducts
      .mockResolvedValueOnce([
        makeProduct({ id: 'p1', price: 5, merchantId: 'merchant-1' }),
      ])
      .mockResolvedValueOnce([
        makeProduct({ id: 'p2', price: 3, merchantId: 'merchant-2' }),
        makeProduct({ id: 'p1b', price: 8, merchantId: 'merchant-1' }),
      ])

    const result = await service.mapRecipe('recipe-1', 'hood-1')

    // Both should be from merchant-1 (preferred) even though merchant-2 is cheaper
    expect(result.matched[1]!.merchantId).toBe('merchant-1')
  })

  // ── Task 4: flash deal price surfaced ─────────────────────────────────────

  it('surfaces flash deal price in matched result', async () => {
    const ingredient = makeIngredient({ suggestedProductId: null })
    const product = makeProduct({ id: 'prod-1', price: 20 })

    repo.findActiveRecipes.mockResolvedValue(makeRecipe([ingredient]))
    repo.findProductById.mockResolvedValue(null)
    repo.fuzzyMatchProducts.mockResolvedValue([product])
    repo.findActiveDealsForProducts.mockResolvedValue([
      { productId: 'prod-1', dealPrice: 15, expiresAt: new Date(Date.now() + 60_000) },
    ])

    const result = await service.mapRecipe('recipe-1', 'hood-1')

    expect(result.matched[0]!.dealPrice).toBe(15)
    expect(result.matched[0]!.unitPrice).toBe(20)
  })

  // ── AC1: Estimated total price ────────────────────────────────────────────

  it('computes estimatedTotalPrice from cheapest non-optional ingredient prices', async () => {
    const ingredients = [
      makeIngredient({ id: 'ingr-1', nameAr: 'أرز', isOptional: false }),
      makeIngredient({ id: 'ingr-2', nameAr: 'بصل', isOptional: true }), // skipped
    ]

    repo.findActiveRecipes.mockResolvedValue(makeRecipe(ingredients))
    repo.findProductById.mockResolvedValue(null)
    repo.fuzzyMatchProducts
      .mockResolvedValueOnce([makeProduct({ price: 25 })])   // أرز
      .mockResolvedValueOnce([makeProduct({ price: 5 })])    // بصل (optional, skipped)

    const result = await service.listRecipes('hood-1')

    expect(result.recipes[0]!.estimatedTotalPrice).toBe(25) // only non-optional
  })

  // ── AC2: Returns 3 alternatives per matched ingredient ────────────────────

  it('returns up to 3 alternatives for each matched ingredient', async () => {
    const ingredient = makeIngredient({ suggestedProductId: null })
    const products = [
      makeProduct({ id: 'p1', merchantId: 'merchant-1' }),
      makeProduct({ id: 'p2', merchantId: 'merchant-1' }),
      makeProduct({ id: 'p3', merchantId: 'merchant-1' }),
      makeProduct({ id: 'p4', merchantId: 'merchant-1' }),
    ]

    repo.findActiveRecipes.mockResolvedValue(makeRecipe([ingredient]))
    repo.findProductById.mockResolvedValue(null)
    repo.fuzzyMatchProducts.mockResolvedValue(products)
    repo.findActiveDealsForProducts.mockResolvedValue([])

    const result = await service.mapRecipe('recipe-1', 'hood-1')

    expect(result.matched[0]!.alternatives).toHaveLength(3)
    expect(result.matched[0]!.alternatives[0]!.productId).toBe('p2')
  })
})
