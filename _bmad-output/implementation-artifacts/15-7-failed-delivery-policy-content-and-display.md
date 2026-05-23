# Story 15-7: Failed Delivery Policy — Content Management & Customer Display

Status: ready-for-dev

## Story

As a customer,
I want to clearly understand the failed delivery policy before I place an order and after my order is confirmed,
So that I know exactly what happens and who is responsible if my delivery cannot be completed — building trust before money changes hands.

## Acceptance Criteria

1. **[Policy displayed at checkout]** Given a customer reaches the payment selection step in checkout, then a collapsed "سياسة الفشل في التوصيل ⓘ" accordion is shown; tapping it expands to show the full policy text fetched from the API.

2. **[Policy displayed in order confirmation]** Given an order is successfully placed, then the order confirmation screen includes a "سياسة التوصيل" section showing a brief summary (max 3 lines) with a "اقرأ المزيد" link to the full policy modal.

3. **[Admin manages policy content]** Given an admin opens the Content Management page, then they can edit the failed delivery policy text in Arabic, set a version label (e.g., "v1.0"), and publish it; unpublished drafts are never shown to customers.

4. **[Policy versioning]** Given an admin publishes a new version of the policy, then the previous version is archived (not deleted); orders placed before the policy update retain a reference to the policy version that was active at time of order placement — for dispute resolution.

5. **[Policy available offline]** Given a customer's device is offline and they open checkout, then the last-fetched policy text (cached locally) is shown with a "آخر تحديث: {date}" indicator.

6. **[Driver app: failed delivery scenarios]** Given a driver cannot complete a delivery (customer absent, wrong address, refused), then the driver app shows the relevant policy clause for each failure reason: "التوصيل الفاشل: {policy excerpt}" — so the driver can communicate the policy to the customer if needed.

7. **[Policy acceptance log]** Given a customer places an order, then a `PolicyAcceptanceLog` record is created linking the order to the policy version that was displayed — enabling audit evidence that the customer saw the policy.

## Tasks / Subtasks

- [ ] Task 1 — Prisma schema
  - [ ] Add `PolicyContent` model:
    ```
    id (uuid PK)
    key String @unique         -- e.g., 'failed_delivery_policy'
    title String               -- Arabic display title
    bodyAr String              -- full Arabic policy text (markdown supported)
    summaryAr String           -- ≤ 3-line Arabic summary
    version String             -- e.g., '1.0'
    publishedAt DateTime?      -- null = draft
    archivedAt DateTime?       -- null = not archived
    createdAt DateTime @default(now())
    ```
  - [ ] Add `PolicyAcceptanceLog` model:
    ```
    id (uuid PK)
    orderId String @unique (FK → Order)
    policyContentId String (FK → PolicyContent)
    acceptedAt DateTime @default(now())
    ```
  - [ ] Add `policyVersionId String?` to `Order` model (FK → PolicyContent)
  - [ ] Run `pnpm prisma migrate dev --name add-policy-content`
  - [ ] Seed one default published failed delivery policy entry in Arabic

- [ ] Task 2 — Backend: PolicyContentModule
  - [ ] Create `backend/api/src/modules/policy-content/`
  - [ ] `GET /api/v1/policy/:key` (public, no auth) — returns the latest published `PolicyContent` for the given key; 404 if no published version exists
  - [ ] `GET /api/v1/admin/policy` (AdminGuard) — list all policies (all versions including drafts)
  - [ ] `POST /api/v1/admin/policy` (AdminGuard) — create new policy (draft)
  - [ ] `PATCH /api/v1/admin/policy/:id` (AdminGuard) — update draft
  - [ ] `POST /api/v1/admin/policy/:id/publish` (AdminGuard) — publish (sets `publishedAt`, archives previous published version)
  - [ ] Cache `GET /api/v1/policy/:key` response in Redis for 1 hour (invalidated on publish)

- [ ] Task 3 — Order creation: attach policy version
  - [ ] In `OrdersService.createOrder()`: query current published `failed_delivery_policy` → set `order.policyVersionId`
  - [ ] Create `PolicyAcceptanceLog` record at order creation
  - [ ] Include `policyVersion` in order confirmation response DTO

- [ ] Task 4 — Customer app: checkout policy display
  - [ ] Create `PolicyAccordion` component: collapsed by default, title + ⓘ icon, expands to scrollable body text
  - [ ] Add `usePolicyContent(key)` hook: fetches `GET /api/v1/policy/failed_delivery_policy`, caches in AsyncStorage with timestamp
  - [ ] Integrate `PolicyAccordion` into `apps/customer/app/(home)/checkout.tsx` at payment selection step
  - [ ] Offline fallback: read from AsyncStorage cache; show "آخر تحديث: {date}" if from cache

- [ ] Task 5 — Customer app: order confirmation policy summary
  - [ ] Add policy summary section to order confirmation screen
  - [ ] Show `summaryAr` text with "اقرأ المزيد" → opens full-text modal (`PolicyModal` component)
  - [ ] `PolicyModal`: full-screen bottom sheet with scrollable `bodyAr`, version label, close button

- [ ] Task 6 — Driver app: failed delivery policy display
  - [ ] In the driver delivery completion flow (from Story 6-3), add a "مشكلة في التوصيل؟" button
  - [ ] Tapping shows a bottom sheet with the policy summary + failure reason options (customer absent / wrong address / refused)
  - [ ] Each reason maps to the relevant policy clause (parse from `bodyAr` using section markers, or use a separate `driverExcerptsAr` field)

- [ ] Task 7 — Admin UI: Content Management page
  - [ ] Create `apps/admin/app/content/page.tsx` (Next.js 15)
  - [ ] List all policy entries with version history
  - [ ] Textarea to edit `bodyAr` and `summaryAr` (markdown preview)
  - [ ] "نشر" (Publish) button — shows confirmation dialog: "سيتم تطبيق هذه السياسة على جميع الطلبات الجديدة"
  - [ ] Version history table: version label, publishedAt, archivedAt, order count that referenced this version
  - [ ] Add "Content" nav link to admin sidebar

- [ ] Task 8 — Tests
  - [ ] `policy-content.service.spec.ts` — publish sets publishedAt + archives previous; GET returns only published; draft not returned publicly
  - [ ] `orders.service.spec.ts` — createOrder attaches policyVersionId; creates PolicyAcceptanceLog
  - [ ] Customer: `checkout.test.tsx` — PolicyAccordion renders policy text; offline fallback from AsyncStorage
  - [ ] Customer: `order-confirmation.test.tsx` — policy summary visible; "اقرأ المزيد" opens modal

## Dev Notes

### Architecture Guardrails
- **Key-based policy lookup**: The `key = 'failed_delivery_policy'` design allows future policies (returns policy, privacy policy) to reuse the same `PolicyContent` table and endpoints.
- **Markdown in bodyAr**: Use `react-native-markdown-display` in the customer app to render the policy body. This allows admins to use bold, bullets, and headings in the Arabic text. The admin panel can use a simple `<textarea>` with preview.
- **Redis cache**: Cache `GET /api/v1/policy/failed_delivery_policy` for 1 hour. Invalidate on `POST /admin/policy/:id/publish`. This prevents DB queries on every checkout load.
- **Policy acceptance ≠ explicit user consent**: The `PolicyAcceptanceLog` records that the policy was *displayed* to the customer (implicit acceptance by placing order). This is sufficient for Egyptian consumer law purposes — no separate "I agree" checkbox is required unless legal team advises otherwise.
- **Seed the default policy**: The migration seed should include a realistic Arabic failed delivery policy text. Example clauses: "إذا لم يتمكن السائق من التواصل معك خلال 3 دقائق عند الوصول، يُعاد الطلب إلى المتجر والرسوم غير مستردة."

### FR Reference
- FR-04.8: "The system shall display a clear failed delivery policy at checkout and in order confirmation."
- PRD Decision D6: "Must be documented in PRD scoping — customer trust risk if policy unclear."
- Story 15-6 (Launch Readiness): policy published status is a launch prerequisite.

### Existing Codebase Context
- Checkout screen: `apps/customer/app/(home)/checkout.tsx` (Story 4-1)
- Order confirmation: `apps/customer/app/(home)/` (Story 4-1/4-5)
- Delivery completion flow: driver app (Story 6-3)
- Admin layout: `apps/admin/app/` (Stories 9-1 through 9-6)
- OrdersService: `backend/api/src/modules/orders/orders.service.ts`

## Dev Agent Record

### Agent Model Used
_to be filled_

### Debug Log References
_to be filled_
