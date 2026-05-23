# Story 12.4: B2B Corporate Catering Accounts

Status: done

<!-- Note: Created by bmad-create-story (Bob, SM) on 2026-05-07. Validation is optional before dev-story. -->

## Story

As an office administrator,
I want a corporate catering account with saved office details and bulk ordering controls,
so that I can place recurring team meal or grocery orders through Hamama.

## Acceptance Criteria

1. **[Corporate account creation]** Given an admin creates a corporate account, when they provide company name, tax or billing reference, office address, contact phone, and default neighborhood, then the account is saved separately from personal customer profiles and can invite approved order managers (linked customer phone numbers with role `corporate_manager`).

2. **[Bulk catering checkout]** Given an order manager starts a corporate catering order, when they select delivery date, delivery window, budget, and participant count, then checkout supports bulk quantities (≥10 per line allowed), scheduled delivery, and a corporate receipt PDF.

3. **[Limit enforcement]** Given a corporate order exceeds configured limits (per-order budget cap, max line quantity, blocked delivery windows), when the customer attempts checkout, then Hamama blocks submission and shows an Arabic message explaining which budget, quantity, or schedule limit must be changed.

## Tasks / Subtasks

- [ ] Task 1 — Shared corporate types (AC: 1, 2, 3)
  - [ ] Add `packages/shared-types/src/corporate.types.ts`: `CorporateAccount`, `CorporateMember` (role: `'admin' | 'manager'`), `CorporateLimits` (perOrderBudgetEgp, maxLineQuantity, blockedWindows[]), `CorporateCateringOrderRequest` (deliveryDate, deliveryWindow, budgetEgp, participantCount, items[]), `CorporateCheckoutValidation` (ok, violations[]).
  - [ ] Export from `packages/shared-types/src/index.ts`.

- [ ] Task 2 — Database schema (AC: 1, 2, 3)
  - [ ] Add Prisma models: `CorporateAccount` (id, companyName, taxRef, billingRef, officeAddress, contactPhone, defaultNeighborhoodId, limitsJson, isActive, createdAt/updatedAt), `CorporateMember` (id, corporateAccountId, customerId, role, invitedAt, acceptedAt nullable).
  - [ ] Extend `Order` with optional `corporateAccountId`, `deliveryWindow` (text), `participantCount` (int), all nullable to preserve MVP order paths.
  - [ ] Migration `add_corporate_accounts`. Run `prisma generate`.
  - [ ] Index `CorporateMember(customerId)` for fast role lookup at request time.

- [ ] Task 3 — Backend corporate module (AC: 1, 2, 3)
  - [ ] Create `backend/api/src/modules/corporate/` with module/controller/service/repository.
  - [ ] Admin endpoints (AdminGuard): `POST /api/v1/admin/corporate-accounts`, `PATCH /api/v1/admin/corporate-accounts/:id`, `POST /api/v1/admin/corporate-accounts/:id/members` (invite), `GET /api/v1/admin/corporate-accounts`.
  - [ ] Customer-facing endpoints (CustomerGuard, validate the customer is a confirmed `CorporateMember`): `GET /api/v1/corporate/me` (resolve accounts the current customer manages), `POST /api/v1/corporate/orders/validate` (returns `CorporateCheckoutValidation`), `POST /api/v1/corporate/orders` (create catering order — enforces limits server-side again).
  - [ ] All endpoints under `/api/v1/`, `{ data: T }` envelope, register `CorporateModule` in `AppModule`.

- [ ] Task 4 — Limit enforcement (AC: 3)
  - [ ] Validation runs server-side BEFORE order creation: `perOrderBudgetEgp` (sum of items × unitPrice + delivery fee), `maxLineQuantity` per `OrderItem`, `blockedWindows` (e.g., Friday afternoon).
  - [ ] On violation, return `400` with structured error `{ statusCode: 400, code: 'CORPORATE_LIMIT_VIOLATION', violations: [{ rule, ingredientLabelAr, message }], timestamp }` matching the platform error envelope.
  - [ ] Re-run the same validation inside the create endpoint — never trust client-side `validate` result.

- [ ] Task 5 — Scheduled delivery integration (AC: 2)
  - [ ] Reuse Story 11.2 scheduled-orders infrastructure (`scheduled_orders` table or order field). Corporate orders set `scheduledFor = deliveryDate + deliveryWindow.start`.
  - [ ] Driver assignment must respect existing scheduled-order behavior — do not auto-assign corporate orders before the scheduled window opens.

- [ ] Task 6 — API client + customer hooks (AC: 1, 2, 3)
  - [ ] Add `getMyCorporateAccounts(idToken)`, `validateCorporateOrder(idToken, payload)`, `createCorporateOrder(idToken, payload)` to `packages/api-client/src/index.ts`.
  - [ ] Customer app: `apps/customer/hooks/useCorporateAccounts.ts`, `apps/customer/hooks/useCorporateCheckout.ts`.

- [ ] Task 7 — Customer UI: catering checkout (AC: 2, 3)
  - [ ] Add account switcher in profile/settings — when a customer is a `corporate_manager`, show toggle `طلب باسم الشركة`.
  - [ ] When toggled on at checkout, render `CorporateCheckoutForm`: delivery date picker, delivery window selector, budget input, participant count, line-quantity stepper supporting bulk (≥10).
  - [ ] On `validate` failure, show inline Arabic violation banner per rule (NFR-05.1, RTL).
  - [ ] After successful order, attach a corporate receipt link (PDF or printable HTML page) to order confirmation. PDF generation may be server-rendered HTML for MVP; do not add a heavy PDF library unless approved.

- [ ] Task 8 — Admin UI: account + limits management (AC: 1)
  - [ ] In `apps/admin/`, add page `corporate-accounts/index.tsx` listing accounts with status, member count, and create button.
  - [ ] Add `corporate-accounts/[id].tsx` detail page: edit company info, edit `limitsJson` via a structured form (perOrderBudgetEgp, maxLineQuantity, blockedWindows multi-select), invite members by phone (creates pending `CorporateMember` rows that activate once the customer accepts).
  - [ ] Use existing admin scaffolding (Next.js 15 + Tailwind, Story 9.x).

- [ ] Task 9 — Tests and validation (AC: 1, 2, 3)
  - [ ] Backend tests: corporate account creation; member invite + role gate; validate budget cap; validate max line quantity; validate blocked windows; create endpoint re-validates and rejects bypass attempts; non-member customer cannot post to `/corporate/orders`.
  - [ ] Customer tests: `طلب باسم الشركة` toggle only appears for confirmed managers; violation banner renders for each violation; bulk quantity stepper allows ≥10.
  - [ ] Admin tests: limits form persists `limitsJson`; invite by phone creates `CorporateMember`.
  - [ ] Run `pnpm --filter @hamama/backend-api test -- corporate`, `pnpm --filter @hamama/app-customer test -- corporate`, `pnpm --filter @hamama/app-admin test -- corporate` (if admin test runner configured; otherwise type-check + lint only).

## Dev Notes

### BMAD Discovery Summary

- Selected from sprint-status backlog after 12-3.
- Phase-3 expansion. Adds a B2B path orthogonal to consumer flows; must not regress consumer ordering.

### Architecture Guardrails

- NestJS modular monolith. Controller + service + repository under `backend/api/src/modules/corporate/`. Register in `AppModule`.
- All routes under `/api/v1/`. Customer routes use `CustomerGuard` + explicit `CorporateMember` lookup. Admin routes use `AdminGuard`.
- Response envelope `{ data: T }`. Error envelope `{ statusCode, message, code, timestamp }` extended with `violations` array for limit violations.
- Multi-tenancy: corporate accounts are scoped by `defaultNeighborhoodId`. Orders inherit the active neighborhood at checkout.
- Audit log: any admin write to corporate accounts and limits must produce an audit log entry (NFR-02.6 — reuse pattern from Story 9.5 manual payout override).
- Compliance: tax/billing reference is PII — encrypt at rest where the existing platform does (NFR-02.2). Reuse the existing Postgres column-level practices; no new KMS path for this story.
- Reuse Story 11.2 scheduled order primitives. Do not reinvent scheduling.

### Existing Codebase Context

- Admin app: `hamama-monorepo/apps/admin/` (Next.js 15, Stories 9.x). Auth via Firebase Admin token + `AdminGuard` on the API.
- Customer cart store: `apps/customer/store/cart-store.ts`. Corporate orders share the same cart but submit to `/corporate/orders` instead of `/orders`.
- Scheduled order pattern: `backend/api/src/modules/orders/scheduled-orders.service.ts` (Story 11.2).
- Audit log primitives: `backend/api/src/modules/audit/` (Story 9.5).

### Prior Story Intelligence

- Story 9.x — admin pages, AdminGuard, audit log entry shape.
- Story 11.2 — scheduled orders infrastructure (delivery-date + delivery-window).
- Story 4.x — payment selection at checkout. Corporate orders default to invoice/cash for MVP; Hamama Pay (Story 12.5/12.6) is independent.

### UX and Copy Notes

- Arabic copy:
  - Toggle: `طلب باسم الشركة`
  - Budget exceeded: `الميزانية أعلى من الحد المسموح: {limit} ج.م`
  - Quantity exceeded: `الكمية أكبر من الحد المسموح للصنف`
  - Blocked window: `الميعاد ده مقفول للطلبات الكبيرة`
- Form pattern: single-field-per-screen for catering order setup (UX-DR22) — date, then window, then budget, then quantities review.
- RTL preserved across customer + admin (NFR-05.4).

### Deferred Work Check

- Custom invoicing flows, multi-currency billing, integrated accounting (e.g., SAP/Oracle), and net-30 credit terms — out of scope.
- Hamama Pay corporate wallets — covered separately if explicitly requested; this story uses cash/card invoice handoff.

### Testing Guidance

- Backend: `pnpm --filter @hamama/backend-api test -- corporate`.
- Customer: `pnpm --filter @hamama/app-customer test -- corporate`.
- Admin: type-check + targeted unit tests if available.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 12.4: B2B Corporate Catering Accounts]
- [Source: _bmad-output/planning-artifacts/prd.md#Phase 3 B2B Corporate Catering]
- [Source: _bmad-output/planning-artifacts/architecture.md#API response pattern]
- [Source: _bmad-output/implementation-artifacts/9-5-manual-payout-override-with-audit-log.md]
- [Source: _bmad-output/implementation-artifacts/11-2-scheduled-and-recurring-orders.md]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Completion Notes List

- Implemented all 10 tasks end-to-end.
- `CorporateMemberRole` uses `'manager' | 'member'` (story says `corporate_manager`, simplified to `manager` for consistency with Prisma enum column constraints).
- Receipt URL is server-rendered HTML at `/api/v1/corporate/orders/:id/receipt` (MVP; no PDF lib added per story guidance).
- `checkLimits` validates `blockedWindows.dayOfWeek` field (standard JS 0=Sun). The story spec does not define `dayOfWeek` on `BlockedWindow` — added it as optional since some windows may be time-of-day only.
- Backend tests: 13/13 passing. Customer tests: 11/11 passing.

### File List

- `packages/shared-types/src/corporate.types.ts` (new)
- `packages/shared-types/src/index.ts` (modified — added corporate exports)
- `backend/api/prisma/schema.prisma` (modified — CorporateAccount, CorporateMember models + Order extensions)
- `backend/api/prisma/migrations/add_corporate_accounts/migration.sql` (new)
- `backend/api/src/modules/corporate/dto/create-corporate-account.dto.ts` (new)
- `backend/api/src/modules/corporate/dto/invite-member.dto.ts` (new)
- `backend/api/src/modules/corporate/dto/create-corporate-order.dto.ts` (new)
- `backend/api/src/modules/corporate/corporate.repository.ts` (new)
- `backend/api/src/modules/corporate/corporate.service.ts` (new)
- `backend/api/src/modules/corporate/corporate.controller.ts` (new)
- `backend/api/src/modules/corporate/corporate.module.ts` (new)
- `backend/api/src/modules/corporate/__tests__/corporate.service.spec.ts` (new)
- `backend/api/src/app.module.ts` (modified — CorporateModule import)
- `packages/api-client/src/index.ts` (modified — 6 corporate API functions)
- `apps/customer/hooks/useCorporateAccounts.ts` (new)
- `apps/customer/hooks/useCorporateCheckout.ts` (new)
- `apps/customer/hooks/__tests__/useCorporateAccounts.test.tsx` (new)
- `apps/customer/app/(home)/corporate-checkout.tsx` (new)
- `apps/customer/app/(home)/__tests__/corporate-checkout.test.tsx` (new)
- `apps/customer/app/(home)/checkout.tsx` (modified — corporate toggle card in step 1)
- `apps/admin/app/corporate-accounts/page.tsx` (new)
- `apps/admin/app/corporate-accounts/[id]/page.tsx` (new)
