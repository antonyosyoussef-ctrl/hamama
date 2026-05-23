# Story 12.5: Hamama Pay Wallet Ledger & Top-Up

Status: done

<!-- Note: Created by bmad-create-story (Bob, SM) on 2026-05-07. Validation is optional before dev-story. -->

## Story

As a customer,
I want to top up a Hamama Pay wallet and see a clear balance history,
so that I can pay faster without re-entering payment details for every order.

## Acceptance Criteria

1. **[Wallet view]** Given a customer opens Hamama Pay, when the wallet screen loads, then it shows current balance (EGP), pending transactions, completed transactions, failed transactions, and a top-up action.

2. **[Idempotent credit]** Given a customer initiates a top-up, when Paymob confirms the payment webhook, then Hamama credits the wallet exactly once and writes an immutable wallet ledger transaction.

3. **[Webhook safety]** Given a duplicate, failed, or unsigned webhook is received, when the backend validates the event, then wallet balance is not changed and the event is recorded for audit or retry.

## Tasks / Subtasks

- [ ] Task 1 — Shared wallet types (AC: 1, 2, 3)
  - [ ] Add `packages/shared-types/src/wallet.types.ts`: `WalletBalance` (availableEgp, pendingEgp), `WalletTransaction` (id, type: `'top_up' | 'order_charge' | 'order_refund' | 'reservation' | 'reservation_release'`, status: `'pending' | 'completed' | 'failed'`, amountEgp, balanceAfterEgp, createdAt, paymobTransactionId nullable, orderId nullable, descriptionAr), `WalletTopUpRequest`, `WalletTopUpResponse` (paymobIframeUrl, internalRef).
  - [ ] Export from `packages/shared-types/src/index.ts`.

- [ ] Task 2 — Database schema (AC: 1, 2, 3)
  - [ ] Prisma models: `Wallet` (id, customerId UNIQUE, availableEgp Decimal(12,2) default 0, pendingEgp Decimal(12,2) default 0, version Int default 0, createdAt/updatedAt). `WalletTransaction` (id, walletId, type enum, status enum, amountEgp Decimal(12,2), balanceAfterEgp Decimal(12,2), paymobTransactionId UNIQUE nullable, internalRef UNIQUE, orderId nullable, descriptionAr, createdAt). `PaymobWebhookEvent` (id, paymobTransactionId UNIQUE, hmac, rawPayloadJson, processedAt nullable, status: `'pending' | 'processed' | 'rejected'`, rejectReason nullable, createdAt).
  - [ ] Migration `add_hamama_pay_wallet`. Run `prisma generate`.
  - [ ] All money columns `Decimal(12,2)`. Never `Float`. Never `Int` cents for this story (existing money columns in Hamama use Decimal — match convention).

- [ ] Task 3 — Backend wallet module (AC: 1, 2, 3)
  - [ ] Create `backend/api/src/modules/wallet/` with module/controller/service/repository.
  - [ ] `GET /api/v1/wallet/me` (CustomerGuard) → returns `WalletBalance` + last N transactions.
  - [ ] `POST /api/v1/wallet/top-up` (CustomerGuard) body `{ amountEgp }` → creates `WalletTransaction` row with `status='pending'`, generates `internalRef`, returns Paymob payment session URL via `PaymobService` (reuse `backend/api/src/modules/payments/paymob.service.ts`).
  - [ ] `GET /api/v1/wallet/transactions?limit=50&cursor=...` (CustomerGuard) → cursor-paginated history.
  - [ ] Register `WalletModule` in `AppModule`.

- [ ] Task 4 — Webhook idempotency and credit logic (AC: 2, 3)
  - [ ] Extend existing `POST /api/v1/payments/webhook` to route Hamama Pay top-up events. Distinguish via Paymob `merchant_order_id` prefix (e.g., `wallet_topup_<internalRef>`).
  - [ ] Verify HMAC signature against `PAYMOB_HMAC` env. Verify Paymob source IP whitelist (existing infra from Story 4.3).
  - [ ] Insert `PaymobWebhookEvent` row inside a transaction. If `paymobTransactionId` already exists → mark duplicate, return 200 without changing the wallet (idempotent).
  - [ ] On success path: in a single Prisma `$transaction`, update `WalletTransaction` to `status='completed'`, atomically increment `Wallet.availableEgp` using optimistic concurrency on `version` column, set `balanceAfterEgp`, mark `PaymobWebhookEvent.processedAt`.
  - [ ] On Paymob `success=false`: set `WalletTransaction.status='failed'`, do not change balance.
  - [ ] On signature mismatch: insert `PaymobWebhookEvent` with `status='rejected'`, log to Sentry with no PII, return 401 without revealing detail.
  - [ ] Wrap retries idempotently — same `paymobTransactionId` always yields the same final state.

- [ ] Task 5 — API client and customer hooks (AC: 1, 2)
  - [ ] Add `getWallet(idToken)`, `topUpWallet(idToken, amountEgp)`, `getWalletTransactions(idToken, cursor)` to `packages/api-client/src/index.ts`.
  - [ ] Hooks: `apps/customer/hooks/useWallet.ts` (TanStack Query, refetch on focus + on top-up success), `apps/customer/hooks/useWalletTopUp.ts`.

- [ ] Task 6 — Customer wallet UI (AC: 1, 2)
  - [ ] New screen `apps/customer/app/(profile)/wallet/index.tsx` showing balance card (large EGP value), top-up CTA, and transaction list grouped by status (pending / completed / failed).
  - [ ] Top-up flow: amount picker (preset chips 50/100/200/500 EGP + custom), opens Paymob iframe in `WebView` (mirror Story 4.3 pattern), polls `useWallet` on return.
  - [ ] Empty state for first-time wallet: warm Arabic message `لسه مفتحتش حمامة Pay — اشحن أول مرة` (UX-DR15 variant).
  - [ ] Skeleton loading for balance + history (UX-DR21).

- [ ] Task 7 — Tests and validation (AC: 1, 2, 3)
  - [ ] Backend tests: top-up creates pending row + returns Paymob session; webhook with valid HMAC + new tx → wallet credited exactly once; duplicate webhook → no balance change; invalid HMAC → rejected event recorded; failed Paymob status → wallet not credited; concurrent webhook delivery (optimistic concurrency) → exactly-once credit.
  - [ ] Customer tests: balance renders; transaction list renders grouped sections; top-up amount validation; empty state for first-time wallet.
  - [ ] Run `pnpm --filter @hamama/backend-api test -- wallet` and `pnpm --filter @hamama/app-customer test -- wallet`.

## Dev Notes

### BMAD Discovery Summary

- Selected from sprint-status backlog after 12-4.
- Phase-3 financial feature. High-risk surface — money correctness is non-negotiable.

### Architecture Guardrails

- NestJS modular monolith. Controller + service + repository under `backend/api/src/modules/wallet/`. Register in `AppModule`.
- All routes `/api/v1/`, `CustomerGuard`. `{ data: T }` envelope.
- Multi-tenancy: wallet is per customer; not per neighborhood. But `customerId` ownership must be enforced via `req.user.uid`, never trusted from the body.
- Money: `Decimal(12,2)` only. Use Prisma `Decimal` and `Decimal.js` semantics (no JS float arithmetic).
- Idempotency is the primary correctness contract. `paymobTransactionId` is the natural idempotency key. UNIQUE constraint enforces this at DB level.
- Optimistic concurrency on `Wallet.version` to prevent lost updates under concurrent webhook retries.
- All wallet-mutating writes inside Prisma `$transaction` blocks. Never split balance update + ledger insert.
- Webhook security: HMAC signature verification (existing `PAYMOB_HMAC` env), Paymob IP whitelist (existing Nginx + NestJS guard from Story 4.3), TLS 1.2+ (NFR-02.1).
- PCI-DSS scope minimization (NFR-02.4): never store card data — Paymob handles card capture; Hamama only stores `paymobTransactionId` and amounts.
- Audit: every webhook event recorded in `PaymobWebhookEvent` immutably (NFR-02.6).

### Existing Codebase Context

- `backend/api/src/modules/payments/paymob.service.ts` — existing Paymob session creation + webhook signature verification (Story 4.3, driver cashout Story 6.4). Reuse, do not duplicate.
- `backend/api/src/modules/payments/payments.controller.ts` — existing webhook endpoint. Extend the routing logic; do not introduce a second webhook URL.
- Customer payment WebView pattern in `apps/customer/app/(checkout)/payment.tsx` (Story 4.3).
- Sentry config strips PII; ensure wallet logs do not include amounts in error messages beyond what existing payment paths log.

### Prior Story Intelligence

- Story 4.3 — Paymob session + webhook + IP whitelist + HMAC verification.
- Story 6.4 — Paymob driver cashout idempotency pattern. Reuse the same idempotency primitive.
- Story 9.5 — immutable audit log pattern.

### UX and Copy Notes

- Arabic copy:
  - Header: `حمامة Pay`
  - Balance label: `رصيدك`
  - Top-up CTA: `اشحن`
  - Pending row: `بنأكد العملية...`
  - Failed row: `العملية فشلت — مفيش خصم`
  - First-time empty state: `لسه مفتحتش حمامة Pay — اشحن أول مرة`
- Currency formatting always `EGP` with two decimals.
- RTL preserved (NFR-05.4). Skeletons (UX-DR21).

### Deferred Work Check

- Outbound transfers (wallet-to-wallet, wallet-to-bank), KYC lifting limits, lending features — out of scope.
- Wallet usage at checkout is covered by Story 12.6, not here.

### Testing Guidance

- Backend: `pnpm --filter @hamama/backend-api test -- wallet`.
- Customer: `pnpm --filter @hamama/app-customer test -- wallet`.
- Manual smoke: Paymob sandbox top-up end-to-end in staging before any production rollout.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 12.5: Hamama Pay Wallet Ledger & Top-Up]
- [Source: _bmad-output/planning-artifacts/prd.md#Phase 3 Hamama Pay]
- [Source: _bmad-output/planning-artifacts/architecture.md#Paymob webhook]
- [Source: _bmad-output/implementation-artifacts/4-3-vodafone-cash-and-instapay-payment.md]
- [Source: _bmad-output/implementation-artifacts/6-4-instant-cashout-to-vodafone-cash.md]
- [Source: _bmad-output/implementation-artifacts/9-5-manual-payout-override-with-audit-log.md]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Completion Notes List

- Implemented all 7 tasks end-to-end in a single session.
- New Prisma models: `Wallet`, `WalletTransaction`, `PaymobWebhookEvent` with migration SQL.
- `WalletModule` (NestJS): `GET /wallet/me`, `POST /wallet/top-up`, `GET /wallet/transactions` — all behind `CustomerGuard`.
- Webhook routing extended in `PaymentsController`: `WalletService.isWalletTopUp(merchantOrderId)` prefix check; circular dependency resolved with `forwardRef()`.
- Optimistic concurrency via `Wallet.version` (retry up to 5×); HMAC rejection creates audit `PaymobWebhookEvent` with `paymobTransactionId: null`.
- Shared types in `packages/shared-types/src/wallet.types.ts`; API client functions in `packages/api-client/src/index.ts`.
- Customer UI: `apps/customer/app/(profile)/wallet.tsx` — balance card, pending indicator, SectionList grouped by status, preset chips (50/100/200/500 EGP), first-time empty state, RTL Arabic throughout.
- Tests: 12 backend (all pass) + 8 customer (all pass).

### File List

- `packages/shared-types/src/wallet.types.ts` (new)
- `packages/shared-types/src/index.ts` (modified — wallet type re-exports)
- `backend/api/prisma/schema.prisma` (modified — Wallet, WalletTransaction, PaymobWebhookEvent models)
- `backend/api/prisma/migrations/add_hamama_pay_wallet/migration.sql` (new)
- `backend/api/src/modules/wallet/wallet.service.ts` (new)
- `backend/api/src/modules/wallet/wallet.controller.ts` (new)
- `backend/api/src/modules/wallet/wallet.module.ts` (new)
- `backend/api/src/modules/wallet/dto/wallet.dto.ts` (new)
- `backend/api/src/modules/payments/payments.controller.ts` (modified — wallet webhook routing)
- `backend/api/src/modules/payments/payments.module.ts` (modified — forwardRef WalletModule)
- `backend/api/src/app.module.ts` (modified — WalletModule import)
- `packages/api-client/src/index.ts` (modified — getWallet, topUpWallet, getWalletTransactions)
- `apps/customer/constants/query-keys.ts` (modified — WALLET_KEYS)
- `apps/customer/hooks/useWallet.ts` (new)
- `apps/customer/hooks/useWalletTopUp.ts` (new)
- `apps/customer/app/(profile)/wallet.tsx` (new)
- `apps/customer/app/(profile)/_layout.tsx` (modified — wallet stack screen)
- `backend/api/src/modules/wallet/__tests__/wallet.service.spec.ts` (new)
- `apps/customer/__tests__/wallet.test.tsx` (new)
