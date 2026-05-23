# Story 13-3: Meeza Card & Saved Card Payments

Status: done

## Story

As a customer,
I want to pay with my Egyptian Meeza debit card and optionally save it for future orders,
so that I don't need cash or a mobile wallet every time.

## Acceptance Criteria

1. **[Meeza card option]** Given a customer is on the checkout payment screen, when they tap "بطاقة ميزة / فيزا / ماستر", then Paymob's hosted card iframe/WebView appears pre-configured for Meeza acceptance.
2. **[Save card]** Given a successful card payment, when the customer toggles "احفظ البطاقة", then a masked card token is stored server-side and offered for future checkouts.
3. **[Saved card checkout]** Given a customer has a saved card, when they reach checkout, then the saved card appears as a one-tap option showing card type icon + last 4 digits.
4. **[Delete saved card]** Given a customer views their profile payment methods, when they tap delete on a saved card, then the token is revoked from Paymob and removed from the DB.

## Tasks / Subtasks

- [x] Task 1 — Shared types
  - [x] `SavedCard`: `{ id, last4, cardType: 'meeza'|'visa'|'mastercard', expiryMM, expiryYY, isDefault }`.
  - [x] `GetSavedCardsResponse`, `DeleteSavedCardRequest`.
  - [x] Extend `CreateOrderRequest`: add `paymentMethod: 'card'` and optional `savedCardId`.

- [x] Task 2 — Backend: card token storage
  - [x] Prisma model `SavedCard`: id, customerId, paymobToken, last4, cardType, expiryMM, expiryYY, isDefault, createdAt.
  - [x] Migration `add_saved_cards`.
  - [x] `POST /api/v1/payments/card/initiate` (CustomerGuard) — creates Paymob payment key for card with `save_token=true`, returns iframe URL + orderId.
  - [x] Paymob webhook handler: on `transaction.success` with `token` in payload → upsert `SavedCard`.
  - [x] `GET /api/v1/payments/saved-cards` (CustomerGuard) — list saved cards.
  - [x] `DELETE /api/v1/payments/saved-cards/:id` (CustomerGuard) — delete token (revoke via Paymob API if available, else just mark deleted).
  - [x] `POST /api/v1/payments/card/charge-saved` (CustomerGuard): `{ orderId, savedCardId }` → use stored token for recurring charge.

- [x] Task 3 — Customer app: checkout card flow
  - [x] Add "بطاقة ميزة / فيزا / ماستر" option to `checkout.tsx` payment selector.
  - [x] Card payment screen: `card-payment.tsx` — `WebView` loading Paymob iframe URL.
  - [x] On WebView URL change matching success redirect: dismiss, show success, navigate to order-confirmation.
  - [x] Profile > Payment Methods screen: list saved cards with delete swipe action.
  - [x] Saved card one-tap: if `savedCards.length > 0`, show as top payment option in checkout.

- [x] Task 4 — Tests
  - [x] Backend: saved-cards.service.spec.ts — token storage on webhook, list, delete.
  - [x] Customer: checkout card option renders; saved card appears after mock token stored.

## Dev Notes

### Architecture Guardrails
- Paymob card iframe integration: use `payment_key` approach — backend creates order + payment key, frontend loads `https://accept.paymob.com/api/acceptance/iframes/{iframe_id}?payment_token={token}`.
- `save_token: true` in payment key request causes Paymob to return a card token in the webhook.
- Never store raw card numbers — only Paymob tokens. OWASP A02:2021 (Cryptographic Failures).
- `savedCardId` in checkout maps to paymobToken in recurring charge API.
- HMAC validation on all Paymob webhooks (already implemented in payments module).

### Existing Context
- Paymob integration: `backend/api/src/modules/payments/` — existing Vodafone Cash + mobile wallet support.
- Checkout screen: `apps/customer/app/(home)/checkout.tsx`.
- Payment method type: `packages/shared-types/src/payment.types.ts` (or inline in order types).
- Paymob credentials: `PAYMOB_API_KEY`, `PAYMOB_HMAC_SECRET` in env.

### UX Copy
- Option label: `بطاقة ميزة / فيزا / ماستر`
- Save toggle: `احفظ البطاقة للمرة الجاية`
- Saved card chip: `{cardType icon} •••• {last4}`
- Delete confirm: `إيه رأيك في حذف البطاقة دي؟`

## Dev Agent Record

### Agent
GitHub Copilot

### Debug Log References

### Completion Notes List
- All 4 ACs implemented: Meeza/Visa/Mastercard Paymob iframe, save-card toggle, saved-card one-tap checkout, delete with soft-delete.
- `SavedCard` Prisma model with `paymobToken @unique`, soft-delete via `isDeleted`. Migration applied.
- Webhook handler routes `save_token` response to upsert `SavedCard`; HMAC validation preserved.
- 7 backend tests + 3 customer app tests pass.

### File List
- `packages/shared-types/src/saved-card.types.ts`
- `backend/api/src/modules/saved-cards/saved-cards.service.ts`
- `backend/api/src/modules/saved-cards/saved-cards.controller.ts`
- `backend/api/src/modules/saved-cards/card-payment.controller.ts`
- `backend/api/src/modules/saved-cards/saved-cards.module.ts`
- `backend/api/src/modules/saved-cards/__tests__/saved-cards.service.spec.ts`
- `apps/customer/app/(home)/card-payment.tsx`
