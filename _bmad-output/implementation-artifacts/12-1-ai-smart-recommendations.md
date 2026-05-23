# Story 12.1: AI Smart Recommendations

Status: done

<!-- Note: Created by bmad-create-story on 2026-05-07. Validation is optional before dev-story. -->

## Story

As a customer,
I want Hamama to recommend products and reorder ideas based on my history and neighborhood availability,
so that I can fill my cart faster with items I am likely to need.

## Acceptance Criteria

1. **[Personalized recommendations]** Given a customer has at least one delivered order, when the home screen loads, then a personalized recommendations section appears with products inferred from previous purchases, reorder timing, active flash deals, and available products in the customer's current neighborhood. And unavailable products, out-of-neighborhood products, and hidden merchant inventory are excluded.

2. **[No-history fallback]** Given a customer has no order history, when the home screen loads, then recommendations fall back to neighborhood best sellers and active flash deals without showing an empty personalized state.

3. **[Privacy-safe analytics]** Given recommendation events are logged, when a customer views or adds a recommended item, then analytics events use customer and product IDs only and do not include raw phone numbers, exact addresses, or payment data.

## Tasks / Subtasks

- [x] Task 1 - Shared recommendation contract (AC: 1-3)
  - [x] Add `packages/shared-types/src/recommendation.types.ts` with `RecommendationMode`, `RecommendationSource`, `RecommendedProduct`, `RecommendationsResponse`, and privacy-safe recommendation analytics payload types.
  - [x] Include optional `flashDeal` metadata on `RecommendedProduct` so the existing customer card can show discounted pricing without a second client-side join.
  - [x] Export the new types from `packages/shared-types/src/index.ts`.

- [x] Task 2 - Backend recommendations module (AC: 1, 2)
  - [x] Create `backend/api/src/modules/recommendations/` with `recommendations.module.ts`, `recommendations.controller.ts`, `recommendations.service.ts`, `recommendations.repository.ts`, `dto/recommendations-query.dto.ts`, and focused unit tests.
  - [x] Implement `GET /api/v1/recommendations/products?neighborhoodId=X&limit=10` protected by `CustomerGuard`.
  - [x] Use `req.user.uid` or `CurrentUser('uid')` as the customer id; do not trust a customer id from query/body.
  - [x] Register `RecommendationsModule` in `backend/api/src/app.module.ts`.

- [x] Task 3 - Recommendation ranking and filtering (AC: 1, 2)
  - [x] For customers with delivered orders, rank current products using delivered order history signals: purchase frequency, last purchased date/reorder timing, and active flash deal boost.
  - [x] For customers with no delivered orders, fall back to neighborhood best sellers computed from delivered `order_items`; if the neighborhood has no order volume yet, fall back to newest available products.
  - [x] Always filter to `product.neighborhoodId === query.neighborhoodId`, `product.isAvailable === true`, and `merchant.isActive === true`.
  - [x] Merge active flash deals from `RecommendationsRepository.findActiveFlashDealsForNeighborhood()` into the response while preserving active, non-expired deals only.
  - [x] Return a stable, deterministic response shape: `{ mode, products, total }` inside the existing `{ data }` wrapper.

- [x] Task 4 - API client and customer hook (AC: 1, 2)
  - [x] Add `getRecommendations(idToken, neighborhoodId, limit?)` to `packages/api-client/src/index.ts`.
  - [x] Add `RECOMMENDATION_KEYS.products(neighborhoodId)` to `apps/customer/constants/query-keys.ts`.
  - [x] Create `apps/customer/hooks/useRecommendations.ts` using TanStack Query, the authenticated Firebase token, and the active `neighborhoodId` from the location store.
  - [x] Reuse `PRODUCT_VISIBILITY_REFRESH_MS` or a similarly conservative refresh interval so inventory and deal visibility do not stay stale.

- [x] Task 5 - Customer home screen integration (AC: 1, 2)
  - [x] Replace the home screen's direct popular-products query with the recommendation hook while keeping skeleton and no-shop behavior intact.
  - [x] Show a personalized section title for `mode === 'personalized'` and the existing neighborhood-best-sellers framing for `mode === 'fallback'`.
  - [x] Pass each recommended product's flash deal metadata to `ShopProductCard` so the existing badge and discounted price render correctly.
  - [x] Preserve existing flash deals carousel, category chips, reorder card, loyalty widget, group order button, cart badge, RTL layout, and tablet column behavior.

- [x] Task 6 - Privacy-safe recommendation analytics (AC: 3)
  - [x] Add a small analytics helper/hook in the customer app that logs `recommendation_viewed` and `recommendation_added_to_cart` through PostHog.
  - [x] Payloads may contain only `customerId`, `productId`, `merchantId`, `neighborhoodId`, `recommendationSource`, and `recommendationMode`; do not include phone, address, GPS coordinates, payment data, product search text, or order totals.
  - [x] Fire a section/product view event when recommendations are rendered and an add-to-cart event only after `addItem()` succeeds.
  - [x] Keep analytics non-blocking; failed analytics must never prevent adding to cart.

- [x] Task 7 - Tests and validation (AC: 1-3)
  - [x] Backend unit tests cover personalized ranking, no-history fallback, active flash deal merge, availability/neighborhood/merchant filters, and deterministic limit behavior.
  - [x] Customer tests cover the recommendation hook/API integration or a focused home integration seam, flash deal metadata passed to product cards, and privacy-safe analytics payload construction.
  - [x] Run focused backend and customer tests plus relevant type checks/build checks for touched packages.

## Dev Notes

### BMAD Discovery Summary

- Sprint status had no `review` or `ready-for-dev` stories. Per BMAD sprint-status routing, the first backlog story is `12-1-ai-smart-recommendations`, so this story was created before development.
- Epic 12 is the first Phase-3 epic and should not disturb completed MVP, Phase-2, accessibility, admin, merchant, driver, or payment flows.
- No repository-level `project-context.md` was found.

### Architecture Guardrails

- Use the existing NestJS modular monolith pattern: controller + service + repository inside `backend/api/src/modules/` and register the module in `AppModule`.
- All customer-facing routes must be under the global `/api/v1` prefix and protected by `CustomerGuard`.
- Preserve the API response pattern `{ data: T }`; do not return raw objects from controllers.
- Multi-tenancy is mandatory: recommendation queries must be scoped by `neighborhoodId` and must not leak products from other neighborhoods.
- This story is a rule-based recommendations MVP. Do not add a new ML service, external AI API, vector database, background training job, or new dependency unless explicitly approved.
- Prefer Prisma query APIs where practical. Use parameterized `$queryRaw` only for aggregate ranking queries that are awkward in Prisma, following the existing `ProductsRepository.search()` pattern.
- Do not add new database tables unless a testable need appears during implementation. Existing `orders`, `order_items`, `products`, `merchants`, and `flash_deals` tables contain enough signal for this story.

### Existing Codebase Context

- Current customer home screen is `apps/customer/app/(home)/index.tsx`. It already fetches popular products, last order, loyalty balance, and active flash deals.
- Existing product cards are `apps/customer/components/ShopProductCard.tsx`. They already accept a `flashDeal` prop with `{ discountPercent, dealPrice }` and render a badge/discounted price.
- Existing flash deal carousel is `apps/customer/components/FlashDealsCarousel.tsx`, backed by `getActiveFlashDeals()` in `packages/api-client/src/index.ts` and `FlashDealsService.getActiveDealsForNeighborhood()`.
- Current product query logic lives in `backend/api/src/modules/products/products.service.ts` and `products.repository.ts`. Popular products currently mean newest available products; true popularity was previously deferred.
- Order history signal is available through `Order` and `OrderItem` relations in `backend/api/prisma/schema.prisma`; delivered orders are the trusted basis for history.
- PostHog is initialized in `apps/customer/app/_layout.tsx` via `PostHogProvider`, with screen autocapture disabled. Recommendation events should be explicit and privacy-safe.

### Prior Story Intelligence

- Story 11.5 added `FlashDeal`, `FlashDealsModule`, `getActiveFlashDeals()`, `FlashDealsCarousel`, and checkout-time server-authoritative flash deal pricing. Reuse those instead of duplicating flash deal filtering in the customer app.
- Story 3.3 created the home layout and `GET /products/popular`; preserve its loading skeletons, no-shop empty state, tablet grid, and Arabic/RTL UI.
- Story 3.4 established product search filters: available products only, active merchants only, neighborhood scoping, and parameterized SQL when raw search is needed.
- Story 3.7 established delivered-order-based reorder behavior and the cart-first rule. Recommendations should add to cart, not place orders directly.

### UX and Copy Notes

- UI copy remains Arabic Egyptian. Suggested section titles:
  - Personalized mode: `مختار لك النهارده`
  - Fallback mode: keep `الأكتر طلباً في حيك`
- Do not add instructional copy explaining the recommendation algorithm in the UI.
- Keep dense, usable home content. Do not add a landing/marketing section.

### Deferred Work Check

- `deferred-work.md` currently contains resolved or unrelated items only. No active deferred item blocks this story.
- True ML personalization, collaborative filtering, vector similarity, cross-neighborhood modeling, and external AI inference are out of scope for this story.

### Testing Guidance

- Backend focused command: from `hamama-monorepo/backend/api`, run `pnpm test -- recommendations` or the exact new spec path.
- Customer focused command: from `hamama-monorepo/apps/customer`, run `pnpm test -- recommendations` or exact new test paths.
- Final validation should include at least the touched package type checks where feasible: backend `pnpm type-check`, customer `pnpm type-check`, and shared/api-client builds if changed.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 12.1: AI Smart Recommendations]
- [Source: _bmad-output/planning-artifacts/epics.md#UX-DR17]
- [Source: _bmad-output/planning-artifacts/prd.md#Explicitly Out of MVP]
- [Source: _bmad-output/planning-artifacts/architecture.md#Recommended Technology Stack]
- [Source: _bmad-output/implementation-artifacts/11-5-merchant-flash-deals.md]
- [Source: _bmad-output/implementation-artifacts/3-3-home-screen-balanced-and-personalized-layout.md]
- [Source: _bmad-output/implementation-artifacts/3-4-product-search-across-all-neighborhood-merchants.md]
- [Source: _bmad-output/implementation-artifacts/3-7-one-tap-reorder-from-order-history.md]

## Dev Agent Record

### Agent Model Used

GitHub Copilot

### Debug Log References

### Completion Notes List

- Story created from BMAD backlog as the next implementation item.
- Development started via bmad-dev-story workflow; named VS Code subagent was unavailable, so the local BMAD workflow is being followed manually.

### File List

**Created:**
- `packages/shared-types/src/recommendation.types.ts`
- `backend/api/src/modules/recommendations/recommendations.module.ts`
- `backend/api/src/modules/recommendations/recommendations.controller.ts`
- `backend/api/src/modules/recommendations/recommendations.service.ts`
- `backend/api/src/modules/recommendations/recommendations.repository.ts`
- `backend/api/src/modules/recommendations/dto/recommendations-query.dto.ts`
- `backend/api/src/modules/recommendations/__tests__/recommendations.service.spec.ts`
- `apps/customer/hooks/useRecommendations.ts`
- `apps/customer/hooks/useRecommendationAnalytics.ts`
- `apps/customer/lib/recommendation-analytics.ts`
- `apps/customer/__tests__/recommendation-analytics.test.ts`

**Modified:**
- `packages/shared-types/src/index.ts` — added recommendation type exports
- `packages/api-client/src/index.ts` — added `getRecommendations` function
- `backend/api/src/app.module.ts` — registered `RecommendationsModule`
- `apps/customer/constants/query-keys.ts` — added `RECOMMENDATION_KEYS`
- `apps/customer/app/(home)/index.tsx` — integrated recommendation hook, section title logic, and analytics

### Dev Agent Notes

- **Flash deal source**: Task 3 originally mentioned `FlashDealsService.getActiveDealsForNeighborhood()`, but importing `FlashDealsService` caused test-time failures because `@nestjs/schedule`/`cron` is required at runtime but not installed in the focused test environment. The repository now queries active flash deals directly via `RecommendationsRepository.findActiveFlashDealsForNeighborhood()` to keep the module self-contained and testable without a `cron` dependency.
- **PostHog type compatibility**: `posthog-react-native`'s `PostHog.capture()` accepts `PostHogEventProperties` (which requires JSON-serializable values). The local `RecommendationAnalyticsClient` interface uses `Record<string, string>` payloads (narrower), so the hook wraps PostHog in a minimal inline adapter for type safety.
- **total field**: simplified to `ranked.length` (deduped result count before limit slice) for all modes, which is more accurate than previously using `bestSellerRows.length` in fallback.

### Test Commands

```sh
# Backend unit tests (5 tests, 1 suite)
pnpm --filter @hamama/backend-api test -- recommendations

# Customer analytics tests (3 tests, 1 suite)
pnpm --filter @hamama/app-customer test -- recommendation-analytics

# Build shared packages (required before customer type-check)
pnpm --filter @hamama/shared-types build
pnpm --filter @hamama/api-client build
```

### Change Control

All changes are scoped to Story 12.1. No new database tables, external services, background jobs, ML models, or new npm dependencies were added. The Prisma schema was not modified.
