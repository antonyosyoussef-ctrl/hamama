# Story 10.4: EmptyStateScreen Variants

Status: done

## Story

As a user encountering an empty list,
I want to see a helpful illustrated message instead of a blank screen,
So that I understand the context and know what action to take next.

## Acceptance Criteria

1. **[No order history]** Given a customer has no order history, when they open Orders, then `EmptyStateScreen` renders with Hamama illustration, `لسه ماطلبتش حاجة - اطلب دلوقتي!`, and `تسوق الآن` CTA to Home.

2. **[No search results]** Given product search returns zero results, when results render, then `EmptyStateScreen` shows `مفيش نتايج لـ '[query]'` and `مسح البحث` button.

3. **[Merchant no completed orders today]** Given a merchant has no completed orders today, when they view earnings Today tab, then `EmptyStateScreen` shows `مفيش أوردرات النهارده لسه - استنى الطلبات!` with no CTA.

4. **[Offline fetch failure]** Given the app has no internet connection, when a data-loading screen fails, then `EmptyStateScreen` shows `مفيش إنترنت - تحقق من الاتصال` and a `حاول تاني` retry button.

5. **[Reusable variants]** Given new screens need empty states, when developers use the component, then variants are typed and prevent ad hoc copy/layout drift.

6. **[Accessibility]** Given empty state renders, when TalkBack focuses it, then illustration has suitable semantics and CTA/retry buttons have Arabic labels.

## Tasks / Subtasks

- [ ] Task 1 - Shared EmptyStateScreen variants (AC: 1-6)
  - [ ] Move or extend existing `EmptyStateScreen` into shared UI if not already shared.
  - [ ] Define typed variants: no orders, no results, merchant no earnings, offline, no shops, no history.
  - [ ] Add Arabic copy constants and CTA config.

- [ ] Task 2 - Customer integrations (AC: 1, 2, 4, 6)
  - [ ] Update Orders history, search results, category/no products, and offline data-loading states.
  - [ ] Ensure `مسح البحث` clears search query and `تسوق الآن` navigates home.

- [ ] Task 3 - Merchant integrations (AC: 3, 4, 6)
  - [ ] Update merchant earnings today tab and relevant order/inventory empty states.
  - [ ] Avoid CTA where the user has no useful action.

- [ ] Task 4 - Visual asset and accessibility (AC: 5, 6)
  - [ ] Use existing Hamama illustration/asset if present; otherwise add a lightweight reusable asset consistent with design system.
  - [ ] Add accessibility labels/hints and reduced-motion-safe rendering.

- [ ] Task 5 - Tests (AC: 1-6)
  - [ ] Add shared component tests for variant copy, CTA behavior, retry action, and accessibility labels.
  - [ ] Add screen tests for search empty state and merchant earnings empty state.

## Dev Notes

### Architecture Guardrails

- Use one reusable component with typed variants instead of copying empty-state markup across apps.
- Empty states should be helpful but not marketing pages.
- Keep visual dimensions stable so empty states do not push important navigation out of view.

### Existing Codebase Context

- Customer app already has `apps/customer/components/EmptyStateScreen.tsx` from earlier stories.
- Shared UI package has `SkeletonPlaceholder` and `DelightMoment`; consider whether EmptyState belongs there for cross-app use.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 10.4]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#EmptyStateScreen]
- [Source: hamama-monorepo/apps/customer/components/EmptyStateScreen.tsx]

## Dev Agent Record

### Agent Model Used

GitHub Copilot

### Debug Log References

### Completion Notes List

- Moved `EmptyStateScreen` to `packages/ui/src/components/EmptyStateScreen.tsx` so both customer and merchant apps share the same component.
- `apps/customer/components/EmptyStateScreen.tsx` is now a re-export stub pointing to `@hamama/ui`.
- Added three new typed variants: `no-history` (AC1 — updated copy + تسوق الآن CTA), `merchant-no-earnings` (AC3 — no CTA), `offline` (AC4 — حاول تاني retry).
- Updated `no-results` variant to use `مفيش نتايج لـ '[query]'` copy and added `مسح البحث` CTA (AC2).
- `apps/customer/app/(home)/search.tsx`: passes `onAction={handleClear}` to no-results EmptyStateScreen; replaces inline error View with `EmptyStateScreen variant="offline"` using query refetch as retry.
- `apps/merchant/app/(home)/earnings.tsx`: replaced inline empty-state View/Text with `<EmptyStateScreen variant="merchant-no-earnings" testID="empty-state" />`.
- `useProductSearch.ts`: added `refetch` to return value so search screen can retry on error.
- `EmptyStateScreen` accepts optional `testID` prop for test targeting.
- Illustration emoji hidden from TalkBack via `accessibilityElementsHidden`; container uses `accessibilityRole="alert"` (AC6).
- All tests updated: customer `EmptyStateScreen.test.tsx` (14 tests covering all variants + a11y), `packages/ui` export/type test, `merchant-earnings.spec.tsx` (AC3 coverage + mock updated), `search.test.tsx` (new copy + refetch mock), `reorder.test.tsx` (updated copy).

### File List

- `packages/ui/src/components/EmptyStateScreen.tsx` — new shared component (AC1–6)
- `packages/ui/src/index.ts` — exports `EmptyStateScreen`, `EmptyStateVariant`, `EmptyStateScreenProps`
- `packages/ui/src/__tests__/EmptyStateScreen.test.tsx` — export / type unit tests
- `apps/customer/components/EmptyStateScreen.tsx` — re-export from `@hamama/ui`
- `apps/customer/hooks/useProductSearch.ts` — added `refetch` to return value
- `apps/customer/app/(home)/search.tsx` — no-results onAction + offline EmptyState for errors (AC2, AC4)
- `apps/customer/components/__tests__/EmptyStateScreen.test.tsx` — updated for all 5 variants (AC1–6)
- `apps/customer/app/(home)/__tests__/search.test.tsx` — updated mock + copy (AC2)
- `apps/customer/app/(home)/__tests__/reorder.test.tsx` — updated copy (AC1)
- `apps/merchant/app/(home)/earnings.tsx` — uses shared EmptyStateScreen (AC3)
- `apps/merchant/__tests__/merchant-earnings.spec.tsx` — updated mock + AC3 assertion
