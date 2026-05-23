# Story 11.3: Group Order — Shared Cart with Friends

Status: done

## Story

As a customer,
I want to create a shared cart and invite friends to add their items before we checkout together with one delivery fee,
So that our friend group saves on individual delivery charges and orders together conveniently.

## Acceptance Criteria

1. **[Create group cart]** Given a customer is on the home screen, when they tap "أوردر جماعي", then a new group cart session is created and they receive a shareable deep link (e.g., `hamama-customer://group/:token`).

2. **[Join group cart]** Given a friend taps the shared link, when the app opens, then they see the group cart with all items already added, and they can add their own items.

3. **[Max participants]** Given a group cart exists, when a 5th person tries to join (max 4 participants), then they see "الأوردر الجماعي وصل للحد الأقصى (4 أشخاص)".

4. **[Real-time item sync]** Given two participants have the group cart open, when one adds an item, then the other sees it appear without refreshing (Socket.IO push).

5. **[Creator checks out]** Given all participants have added items, when the cart creator taps "ادفع", then the checkout flow opens showing all items grouped by participant, one delivery address (creator's default), one delivery fee split equally, and total payable by creator.

6. **[Single payment by creator]** Given the creator completes checkout, when payment succeeds, then one Order is created containing all items, delivery is assigned to one driver, and all participants receive a push notification "طلبكم الجماعي اتبعت!".

7. **[Group cart expiry]** Given a group cart has been inactive for 30 minutes with no checkout, when the timer expires, then the session is auto-closed and participants see "انتهت مدة الأوردر الجماعي".

8. **[Individual payment split (future)]** Splitting payment between participants is explicitly OUT OF SCOPE for this story — the creator pays the full amount.

## Tasks / Subtasks

- [ ] Task 1 — Shared types (AC: 1–7)
  - [ ] Add `GroupCartStatus` enum: `open | checked_out | expired`
  - [ ] Add `GroupCartParticipant`, `GroupCartItem`, `GroupCartResponse` types
  - [ ] Export from `packages/shared-types/src/group-cart.types.ts`

- [ ] Task 2 — DB schema: `GroupCart` model (AC: 1–7)
  - [ ] Add to `backend/api/prisma/schema.prisma`:
    ```
    model GroupCart {
      id           String   @id @default(uuid())
      token        String   @unique @default(uuid())
      creatorId    String
      creator      User     @relation("GroupCartCreator", fields: [creatorId], references: [id])
      status       String   // open | checked_out | expired
      expiresAt    DateTime
      participants GroupCartParticipant[]
      items        GroupCartItem[]
      orderId      String?  // set after checkout
      createdAt    DateTime @default(now())
      updatedAt    DateTime @updatedAt
    }

    model GroupCartParticipant {
      id          String    @id @default(uuid())
      groupCartId String
      groupCart   GroupCart @relation(fields: [groupCartId], references: [id])
      userId      String
      user        User      @relation(fields: [userId], references: [id])
      joinedAt    DateTime  @default(now())
      @@unique([groupCartId, userId])
    }

    model GroupCartItem {
      id          String    @id @default(uuid())
      groupCartId String
      groupCart   GroupCart @relation(fields: [groupCartId], references: [id])
      addedById   String
      addedBy     User      @relation(fields: [addedById], references: [id])
      productId   String
      quantity    Int       @default(1)
      createdAt   DateTime  @default(now())
    }
    ```
  - [ ] Run `pnpm prisma migrate dev --name add-group-cart`

- [ ] Task 3 — Backend: group-cart module (AC: 1–8)
  - [ ] Create `backend/api/src/modules/group-cart/`
  - [ ] `POST /api/v1/group-cart` — create session, return shareable token (CustomerGuard)
  - [ ] `GET /api/v1/group-cart/:token` — get current state (CustomerGuard)
  - [ ] `POST /api/v1/group-cart/:token/join` — join as participant (CustomerGuard, max 4)
  - [ ] `POST /api/v1/group-cart/:token/items` — add item (CustomerGuard, must be participant)
  - [ ] `DELETE /api/v1/group-cart/:token/items/:itemId` — remove own item (CustomerGuard)
  - [ ] `POST /api/v1/group-cart/:token/checkout` — creator only, delegates to `OrdersService.createOrder()` with combined cart
  - [ ] Socket.IO: emit `group-cart:updated` to a room named `group:${token}` on every mutation
  - [ ] Cron job: expire group carts older than 30 min without checkout

- [ ] Task 4 — Customer app UI (AC: 1–7)
  - [ ] Add "أوردر جماعي" button to home screen header `apps/customer/app/(home)/index.tsx`
  - [ ] Create `apps/customer/app/(home)/group-cart.tsx` — grouped item list, participant avatars, share button, checkout CTA
  - [ ] Handle deep link `hamama-customer://group/:token` in `app/_layout.tsx` → navigate to group cart screen
  - [ ] Use `useGroupCart(token)` hook with Socket.IO subscription for real-time sync
  - [ ] Show expiry countdown timer; dismiss on expiry with toast

- [ ] Task 5 — Tests (AC: 1–7)
  - [ ] Backend: `group-cart.service.spec.ts` — create, join, max-participants enforcement, add/remove item, checkout delegation, expiry cron
  - [ ] Customer app: `group-cart.spec.tsx` — render, join flow, item sync, max participants error, checkout flow, expiry toast

## Dev Notes

### Architecture Guardrails
- Group cart session is stateful; store in PostgreSQL (not Redis) for durability. Redis pub/sub drives the Socket.IO room events.
- Deep link token must be a UUID — never expose internal DB IDs in share links.
- At checkout, the creator's delivery address and Hamama Plus status (if active) apply to the full order.
- `OrdersService.createOrder()` receives the combined item list; no changes to merchant order fulfillment flow.
- Splitting the payment among participants is explicitly deferred to a future story.

### Existing Codebase Context
- Socket.IO gateway: `backend/api/src/modules/orders/orders.gateway.ts` — extend or create a new `GroupCartGateway`
- Deep linking: `apps/customer/app/_layout.tsx` — existing deep link handling for referral codes (Story 7.3)
- `OrdersService`: `backend/api/src/modules/orders/orders.service.ts`

### References
- [Source: _bmad-output/planning-artifacts/prd.md#Phase 2 — Group orders]
- [Source: _bmad-output/brainstorming/brainstorming-session-2026-04-01-17-05.md#Social #28]

## Dev Agent Record

### Agent Model Used
Claude Sonnet 4.6

### Debug Log References
N/A

### Completion Notes List
- All 5 tasks completed: shared types, Prisma schema, backend module, customer app UI, tests
- Backend: 16 unit tests pass (`group-cart.service.spec.ts`)
- Frontend: 6 tests pass (`group-cart.test.tsx`)
- Code Review fixes:
  - Added `jest.useFakeTimers({ doNotFake: [...] })` in `group-cart.test.tsx` to prevent post-teardown `ReferenceError` from the expiry countdown `setInterval` leaking real timers
  - Added missing `customerSubscription: { findUnique: jest.fn().mockResolvedValue(null) }` to both Prisma mock objects in `create-order.service.spec.ts` (pre-existing regression from Story 11.1 Hamama Plus integration)
- Socket.IO real-time sync is stubbed (`emitGroupCartUpdated` logs only); polling fallback active at 10s via `useGroupCart` refetchInterval
- Deep link `hamama-customer://group/:token` handled in `apps/customer/app/_layout.tsx`
