# Story 12.2: Recipe-to-Cart Bundles

Status: done

<!-- Note: Created by bmad-create-story (Bob, SM) on 2026-05-07. Validation is optional before dev-story. -->
<!-- Implemented 2026-05-07: Backend RecipesModule (NestJS), Prisma models (recipes + recipe_ingredients), seed data (6 Egyptian recipes), api-client functions, shared types, customer app list + review screens, home screen banner. All 7 customer tests and 8 backend tests pass. -->

## Story

As a customer,
I want to pick a recipe and add its ingredients to my cart in one flow,
so that I can shop for a meal without searching for every item manually.

## Acceptance Criteria

1. **[Recipe browse]** Given a customer opens the recipe section, when recipes load, then recipe cards show Arabic title, serving size, estimated total price (EGP), preparation time, and an add-to-cart action.

2. **[Ingredient mapping with review]** Given a customer chooses a recipe, when they tap "add ingredients", then Hamama maps required ingredients to available neighborhood products and shows a review screen before changing the cart. And each ingredient row can be accepted, removed, or swapped with an available substitute.

3. **[Multi-merchant cap handling]** Given the mapped recipe would exceed the multi-merchant cart limit (3 merchants per FR-03.3), when the review screen renders, then Hamama prioritizes the nearest eligible merchants and shows an Arabic message listing ingredients that could not be added.

## Tasks / Subtasks

- [ ] Task 1 — Shared recipe contract (AC: 1, 2, 3)
  - [ ] Add `packages/shared-types/src/recipe.types.ts` with `Recipe`, `RecipeIngredient`, `RecipeIngredientMatch`, `RecipeMappingResult` (mapped, unmapped, capLimited), and `RecipeMappingRequest` types.
  - [ ] Export new types from `packages/shared-types/src/index.ts`.

- [ ] Task 2 — Database schema for curated recipes (AC: 1, 2)
  - [ ] Add Prisma models `Recipe` and `RecipeIngredient` to `backend/api/prisma/schema.prisma`. `Recipe`: id, titleAr, servings, prepTimeMinutes, heroImageUrl, isActive, neighborhoodId (nullable for global recipes), createdAt/updatedAt. `RecipeIngredient`: id, recipeId, nameAr, quantityLabelAr (e.g., "كيلو", "علبة"), suggestedProductId (nullable, soft hint), isOptional.
  - [ ] Generate migration `add_recipes_and_ingredients` and run `prisma generate`.
  - [ ] Seed 5–8 curated recipes (e.g., كشري، ملوخية، فتة، محشي) via `backend/api/prisma/seed.ts` with neighborhoodId = null so they apply across launched neighborhoods.

- [ ] Task 3 — Backend recipes module (AC: 1, 2, 3)
  - [ ] Create `backend/api/src/modules/recipes/` with `recipes.module.ts`, `recipes.controller.ts`, `recipes.service.ts`, `recipes.repository.ts`, and DTOs `list-recipes.dto.ts`, `map-recipe.dto.ts`.
  - [ ] `GET /api/v1/recipes?neighborhoodId=X` returns active recipes plus a server-computed estimatedTotalPrice based on cheapest matching available product per ingredient in that neighborhood.
  - [ ] `POST /api/v1/recipes/:id/map` body `{ neighborhoodId }` returns `RecipeMappingResult` with `{ matched: [{ ingredientId, productId, merchantId, unitPrice }], unmapped: [{ ingredientId, reason }], capLimited: [{ ingredientId, reason: 'merchant_cap' }] }`.
  - [ ] All routes protected by `CustomerGuard`; preserve `{ data: T }` response envelope.
  - [ ] Register `RecipesModule` in `backend/api/src/app.module.ts`.

- [ ] Task 4 — Mapping algorithm (AC: 2, 3)
  - [ ] For each ingredient, prefer `suggestedProductId` if it is available, in-neighborhood, on an active merchant, and not flash-deal expired. Otherwise, fuzzy-match `RecipeIngredient.nameAr` against `Product.name` using `ILIKE` in the neighborhood; pick lowest-priced available product on the nearest active merchant.
  - [ ] Honor the 3-merchant cart cap from FR-03.3: prefer ingredients whose merchants are already needed; if a 4th merchant would be required for an ingredient, place it in `capLimited` instead of `matched`.
  - [ ] Exclude products where `isAvailable=false`, `merchant.isActive=false`, or hidden inventory; mirror the visibility rules from `ProductsRepository.search()` (Story 3.4).
  - [ ] Return ingredient swap candidates inline (top 3 alternative products) so the review screen can offer substitutes without a second round trip.

- [ ] Task 5 — API client and customer hooks (AC: 1, 2)
  - [ ] Add `getRecipes(idToken, neighborhoodId)` and `mapRecipe(idToken, recipeId, neighborhoodId)` to `packages/api-client/src/index.ts`.
  - [ ] Add `RECIPE_KEYS` to `apps/customer/constants/query-keys.ts`.
  - [ ] Create `apps/customer/hooks/useRecipes.ts` (list) and `apps/customer/hooks/useRecipeMapping.ts` (mutation) using TanStack Query.

- [ ] Task 6 — Customer UI: list + review + add to cart (AC: 1, 2, 3)
  - [ ] Add route `apps/customer/app/(home)/recipes/index.tsx` rendering `RecipeCard` components (Arabic title, servings, prep time, est. price, add CTA). Reuse skeleton pattern from Story 3.3.
  - [ ] Add route `apps/customer/app/(home)/recipes/[id].tsx` (review screen) rendering `RecipeIngredientReviewList` with rows: ingredient name, mapped product, price, accept/remove/swap controls. Show capLimited section with Arabic header `مش هينفع نضيف الكل في عربية واحدة`.
  - [ ] On confirm, push only `matched` (minus removed) into the existing Zustand cart store `apps/customer/store/cart-store.ts` using current `addItem()` API; preserve cart-source-merchant labels (FR-03.5).
  - [ ] Surface entry from home screen as a category chip / banner card; do not relayout the home grid.

- [ ] Task 7 — Tests and validation (AC: 1, 2, 3)
  - [ ] Backend unit tests for: ingredient mapping prefers suggestedProductId; fuzzy fallback; availability + neighborhood + merchant filters; 3-merchant cap routing into `capLimited`; deterministic order.
  - [ ] Customer tests for: review screen renders mapped/unmapped/capLimited groups; accept/remove/swap mutate local review state without writing to cart; only confirm pushes to cart; Arabic labels and RTL behavior preserved.
  - [ ] Run focused tests: `pnpm --filter @hamama/backend-api test -- recipes` and `pnpm --filter @hamama/app-customer test -- recipe`. Type-check shared-types, api-client, backend, customer.

## Dev Notes

### BMAD Discovery Summary

- Story selected from `_bmad-output/implementation-artifacts/sprint-status.yaml` — first backlog story under epic-12 after 12-1 marked done.
- Epic 12 is Phase-3 expansion. Do not regress MVP, Phase-2, accessibility, payments, admin, merchant, or driver flows.
- No repository-level `project-context.md` was found.

### Architecture Guardrails

- NestJS modular monolith pattern: controller + service + repository inside `backend/api/src/modules/`, registered in `AppModule`.
- All customer routes under `/api/v1/`, protected by `CustomerGuard`. Response envelope `{ data: T }`.
- Multi-tenancy mandatory: every recipe mapping query is scoped by `neighborhoodId`. Recipes themselves may be global (`neighborhoodId = null`), but ingredient → product mapping is always neighborhood-scoped.
- Prefer Prisma query APIs; use `$queryRaw` only for fuzzy ranking if Prisma fluent is awkward, mirroring `ProductsRepository.search()` from Story 3.4.
- Cart-first rule (FR-03.4, FR-03.5): customer never picks a merchant manually. The mapping service auto-selects nearest eligible merchant.
- Multi-merchant cap from FR-03.3 is 3 merchants. Cap routing must be enforced server-side, not client-side.
- No new external services, ML, or vector DBs. This is a curated catalog with deterministic mapping.

### Existing Codebase Context

- Cart store: `apps/customer/store/cart-store.ts` (Zustand). Use existing `addItem()`; do not invent a `bulkAdd`.
- Product visibility logic: `backend/api/src/modules/products/products.repository.ts` (Story 3.4 — `search()`). Reuse predicates: `isAvailable`, `merchant.isActive`, `neighborhoodId`.
- Home layout: `apps/customer/app/(home)/index.tsx` (Story 3.3). Add a recipe entry as a card/chip without disrupting recommendations, flash deals carousel, category chips, or the reorder card.
- Flash deal price merge: optional. If a matched product has an active flash deal, surface dealPrice on the review row but never display non-deal prices when a deal exists (mirror Story 11.5).

### Prior Story Intelligence

- Story 3.4 — search visibility predicates and parameterized SQL pattern.
- Story 3.6 — multi-merchant cart enforcement in cart store and checkout.
- Story 3.7 — one-tap reorder pattern (bulk add to cart from server-resolved items). Use the same UI confirmation pattern (review before mutate).
- Story 11.5 — `FlashDeal` integration; surface dealPrice if present.
- Story 12.1 — recommendation hook and analytics pattern; recipe analytics, if added, must follow the same privacy rules (no PII, no payment data).

### UX and Copy Notes

- Arabic Egyptian copy. Suggested labels:
  - List title: `وصفات حمامة`
  - Add CTA: `ضيف المكونات`
  - Review header: `راجع المكونات قبل ما تضيفها`
  - capLimited message: `مش هينفع نضيف الكل في عربية واحدة — اخترنا الأقرب لحيك`
- Tap targets ≥ 48dp (NFR-05.3). RTL preserved (NFR-05.4). Skeleton loading, not spinners (UX-DR21).
- No icon-only controls without labels in customer-facing UI.

### Deferred Work Check

- True nutritional analysis, calorie counts, dietary filters, user-submitted recipes, and AI recipe generation are out of scope.
- Recipe authoring/admin UI is deferred — seed via Prisma seed only for this story.

### Testing Guidance

- Backend: `pnpm --filter @hamama/backend-api test -- recipes`.
- Customer: `pnpm --filter @hamama/app-customer test -- recipe`.
- Type-check: `pnpm --filter @hamama/shared-types build && pnpm --filter @hamama/api-client build && pnpm --filter @hamama/backend-api type-check && pnpm --filter @hamama/app-customer type-check`.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 12.2: Recipe-to-Cart Bundles]
- [Source: _bmad-output/planning-artifacts/prd.md#Phase 3 Recipe-to-Cart]
- [Source: _bmad-output/planning-artifacts/architecture.md#Recommended Technology Stack]
- [Source: _bmad-output/implementation-artifacts/3-4-product-search-across-all-neighborhood-merchants.md]
- [Source: _bmad-output/implementation-artifacts/3-6-multi-merchant-cart-management.md]
- [Source: _bmad-output/implementation-artifacts/3-7-one-tap-reorder-from-order-history.md]
- [Source: _bmad-output/implementation-artifacts/11-5-merchant-flash-deals.md]
- [Source: _bmad-output/implementation-artifacts/12-1-ai-smart-recommendations.md]

## Dev Agent Record

### Agent Model Used

GitHub Copilot

### Debug Log References

### Completion Notes List

### File List
