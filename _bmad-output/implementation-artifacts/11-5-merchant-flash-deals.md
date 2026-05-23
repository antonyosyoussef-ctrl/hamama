# Story 11.5: Merchant Flash Deals — عروض فلاش

Status: done

## Story

As a merchant,
I want to create a time-limited flash deal on a specific product,
So that I can quickly move excess inventory and attract more customers during slow hours.

## Acceptance Criteria

1. **[Create flash deal]** Given a merchant is on their products screen, when they tap "عرض فلاش" on a product, then a form appears asking for: discount percentage (10–70%), duration (1h / 2h / 4h / 8h), and optional custom note (max 60 chars). On submit the deal is live immediately.

2. **[Max 3 active deals]** Given a merchant tries to create a 4th simultaneous flash deal, when they submit, then an error appears: "الحد الأقصى 3 عروض نشطة في نفس الوقت".

3. **[Flash deal visible on customer home]** Given one or more active flash deals exist in the customer's neighborhood, when the home screen loads, then a "عروض فلاش 🔥" horizontal carousel appears at the top showing product name, original price, discounted price, and countdown timer.

4. **[Flash deal on product card]** Given a product has an active flash deal, when a customer sees it in search or category browse, then a "🔥 -[N]%" badge overlays the product card and the discounted price is shown.

5. **[Discounted price applied at checkout]** Given a customer adds a flash-deal product to their cart, when they checkout before the deal expires, then the discounted price is used. If the deal expires before checkout, the original price is applied and a toast "انتهى العرض — السعر الأصلي طُبِّق" is shown.

6. **[Deal expiry auto-deactivation]** Given a flash deal's duration elapses, when the expiry time passes, then the deal is automatically marked `expired`; product reverts to original price across all client views.

7. **[Merchant can cancel active deal early]** Given a merchant has an active flash deal, when they tap "إنهاء العرض" and confirm, then the deal is immediately marked `cancelled`.

8. **[Push notification to neighborhood]** Given a new flash deal is created, when it goes live, then an FCM topic notification is sent to all customers in the merchant's neighborhood: "[اسم المنتج] بخصم [N]% لمدة [X] ساعة فقط! 🔥".

## Tasks / Subtasks

- [ ] Task 1 — Shared types (AC: 1–8)
  - [ ] Add `FlashDealStatus` enum: `active | expired | cancelled`
  - [ ] Add `FlashDeal`, `CreateFlashDealRequest`, `FlashDealResponse` types
  - [ ] Export from `packages/shared-types/src/flash-deal.types.ts`

- [ ] Task 2 — DB schema: `FlashDeal` model (AC: 1–8)
  - [ ] Add to `backend/api/prisma/schema.prisma`:
    ```
    model FlashDeal {
      id               String   @id @default(uuid())
      merchantId       String
      merchant         Merchant @relation(fields: [merchantId], references: [id])
      productId        String
      product          Product  @relation(fields: [productId], references: [id])
      discountPercent  Int      // 10–70
      originalPrice    Decimal
      dealPrice        Decimal
      note             String?  // max 60 chars
      status           String   // active | expired | cancelled
      startsAt         DateTime @default(now())
      expiresAt        DateTime
      createdAt        DateTime @default(now())
      updatedAt        DateTime @updatedAt
    }
    ```
  - [ ] Run `pnpm prisma migrate dev --name add-flash-deal`

- [ ] Task 3 — Backend: flash-deals module (AC: 1–8)
  - [ ] Create `backend/api/src/modules/flash-deals/`
  - [ ] `POST /api/v1/merchant/flash-deals` — create deal (MerchantGuard; max 3 active check)
  - [ ] `GET /api/v1/merchant/flash-deals` — list merchant's deals with status (MerchantGuard)
  - [ ] `DELETE /api/v1/merchant/flash-deals/:id` — cancel early (MerchantGuard, own deals only)
  - [ ] `GET /api/v1/flash-deals/active` — active deals in customer's neighborhood (CustomerGuard)
  - [ ] Cron job: every 5 minutes, mark expired deals; no manual polling needed on frontend
  - [ ] Hook into `OrdersService.createOrder()`: resolve active deal price at order creation time (server is source of truth); if expired, use original price
  - [ ] FCM: on deal creation, send topic notification to `neighborhood_${neighborhoodId}_customers`

- [ ] Task 4 — Merchant app UI (AC: 1, 2, 7)
  - [ ] Add "عرض فلاش 🔥" button to each product row in `apps/merchant/app/(home)/inventory.tsx`
  - [ ] Build `FlashDealFormModal` — discount %, duration picker, optional note, submit
  - [ ] Add "عروضي النشطة" section in inventory screen showing active deals with cancel option

- [ ] Task 5 — Customer app UI (AC: 3, 4, 5)
  - [ ] Add "عروض فلاش 🔥" carousel to `apps/customer/app/(home)/index.tsx` (above category grid)
  - [ ] Add "🔥 -[N]%" badge overlay to `ProductCard` component when product has active deal
  - [ ] In `cart.tsx`: if a cart item's deal expired at checkout time, show toast and update price display
  - [ ] `useFlashDeals()` hook: polls `GET /flash-deals/active` every 60 seconds (or Socket.IO push if available)

- [ ] Task 6 — Tests (AC: 1–8)
  - [ ] Backend: `flash-deals.service.spec.ts` — create, max-3 enforcement, active list, cancel, expiry cron, price-at-checkout logic, FCM notification
  - [ ] Merchant app: `flash-deal-form.spec.tsx` — form validation, max-limit error, active deals list, cancel
  - [ ] Customer app: `flash-deals-carousel.spec.tsx` — deal display, countdown, expired price fallback toast

## Dev Notes

### Architecture Guardrails
- Deal price is calculated and stored at creation time (`dealPrice = originalPrice * (1 - discountPercent/100)`). Do NOT recalculate on every request.
- At order creation, always verify deal status in DB before applying price — frontend display is informational only.
- FCM topic for customers per neighborhood: `neighborhood_{neighborhoodId}_customers` — ensure customers are subscribed to their neighborhood's topic on login (add to auth flow if not already done).
- Max 3 active deals is per-merchant — check `COUNT(*) WHERE merchantId = X AND status = 'active'`.

### Existing Codebase Context
- Inventory management: `apps/merchant/app/(home)/inventory.tsx` (Story 5.5)
- FCM topics: `backend/api/src/modules/fcm/fcm.service.ts` — topic messaging already used for notifications
- `ProductCard` component: `apps/customer/app/(home)/components/ProductCard.tsx`
- `OrdersService`: `backend/api/src/modules/orders/orders.service.ts`

### References
- [Source: _bmad-output/brainstorming/brainstorming-session-2026-04-01-17-05.md#SCAMPER-R #76, Merchant #10]
- [Source: _bmad-output/planning-artifacts/prd.md#Merchant Business Tools]

## Dev Agent Record

### Agent Model Used

### Debug Log References

### Completion Notes List
