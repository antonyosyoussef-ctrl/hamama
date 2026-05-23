# Story 12.3: Arabic Voice Ordering

Status: done

<!-- Note: Created by bmad-create-story (Bob, SM) on 2026-05-07. Validation is optional before dev-story. -->

## Story

As a customer,
I want to speak an Arabic order request and review the parsed cart items,
so that I can order quickly when typing is inconvenient.

## Acceptance Criteria

1. **[Permission gate]** Given a customer taps the microphone action for the first time, when microphone permission is requested, then the app explains the permission in Arabic and continues only after explicit approval. And denial routes the customer back to text search with a non-blocking Arabic toast.

2. **[Confirm before cart change]** Given a customer records an Arabic voice request, when speech recognition completes, then the app displays parsed products, quantities, and confidence indicators on an editable confirmation screen. And no item is added to the cart until the customer taps `أضف للعربية`.

3. **[Low-confidence fallback]** Given the voice request cannot be confidently parsed, when recognition fails or returns confidence below the configured threshold, then the app falls back to product search with the recognized text and shows a friendly Arabic retry option.

## Tasks / Subtasks

- [ ] Task 1 — Shared voice contract (AC: 2, 3)
  - [ ] Add `packages/shared-types/src/voice-order.types.ts`: `VoiceParseRequest`, `VoiceParsedItem` (rawText, productCandidates, quantity, unit, confidence), `VoiceParseResponse` (mode: 'parsed' | 'low_confidence', items, fallbackQuery).
  - [ ] Export from `packages/shared-types/src/index.ts`.

- [ ] Task 2 — Backend voice parsing module (AC: 2, 3)
  - [ ] Create `backend/api/src/modules/voice-orders/` with module/controller/service/DTO. `POST /api/v1/voice-orders/parse` body `{ transcript, neighborhoodId }`, protected by `CustomerGuard`.
  - [ ] Service tokenizes Arabic transcript, maps tokens to products in the customer's neighborhood using a deterministic Arabic normalizer (strip tashkeel, fold ا/أ/إ/آ, ة→ه, ى→ي) and `ILIKE` against `Product.name`.
  - [ ] Extract Arabic numerals + spelled-out numbers (واحد، اتنين، تلاتة، ربع، نص، كيلو، علبة) using a small in-repo lexicon table (no external NLP service).
  - [ ] Per item: confidence = (matched-token weight) × (product availability boost). Threshold default 0.55 (env-tunable `VOICE_CONFIDENCE_THRESHOLD`). Below threshold ⇒ response mode `low_confidence` with `fallbackQuery = transcript`.
  - [ ] Filter products by `isAvailable=true`, `merchant.isActive=true`, neighborhood scope (mirror Story 3.4 visibility rules).
  - [ ] Register `VoiceOrdersModule` in `AppModule`.

- [ ] Task 3 — Mobile speech-to-text capture (AC: 1, 2)
  - [ ] Use `expo-speech-recognition` (or `@react-native-voice/voice` if Expo SDK already pins it; verify in `apps/customer/package.json` before adding). Lock locale to `ar-EG`.
  - [ ] Add permission flow: first-tap shows an Arabic explainer modal (`اسمحلنا نسمعك علشان نفهم طلبك`); only after `Accept` request OS permission.
  - [ ] On denial, do not nag — show Arabic toast `محتاجين إذن المايك` with a CTA to settings.

- [ ] Task 4 — API client + hook (AC: 2, 3)
  - [ ] Add `parseVoiceOrder(idToken, transcript, neighborhoodId)` to `packages/api-client/src/index.ts`.
  - [ ] Create `apps/customer/hooks/useVoiceOrder.ts` (TanStack Query mutation) wrapping speech capture + backend parse. Keep speech capture cancelable (release mic on unmount or screen blur).

- [ ] Task 5 — Confirmation screen UI (AC: 2, 3)
  - [ ] Add `apps/customer/app/(home)/voice-order.tsx` with: mic button (large, 80dp, pulsing while listening), live transcript line, confirmation list of parsed items (each row: product candidate dropdown, quantity stepper, confidence chip اللون أخضر/أصفر/أحمر), and a single `أضف للعربية` button.
  - [ ] Items only push to Zustand cart store on explicit confirm — never on parse completion.
  - [ ] Low-confidence response routes to existing search screen (Story 3.4) prefilled with `fallbackQuery` and shows Arabic banner `جربنا نفهم — جرب تكتب`.

- [ ] Task 6 — Privacy and analytics (AC: 1, 2, 3)
  - [ ] Do not persist raw audio. Send transcript only to backend; do not log transcript content in Sentry/PostHog.
  - [ ] PostHog events `voice_capture_started`, `voice_parsed`, `voice_confirmed`, `voice_low_confidence` — payload limited to `customerId`, `neighborhoodId`, `itemCount`, `mode`. No transcript text, no PII.

- [ ] Task 7 — Tests and validation (AC: 1, 2, 3)
  - [ ] Backend tests: Arabic normalization (tashkeel, ا variants, ة→ه), number extraction (digits + spelled-out), confidence threshold routing to `low_confidence`, neighborhood/availability filters, deterministic ordering.
  - [ ] Customer tests: permission denial path (no mic call), confirmation list mutates only local state until confirm, low-confidence routes to search with prefilled query, no transcript in analytics payload.
  - [ ] Run `pnpm --filter @hamama/backend-api test -- voice` and `pnpm --filter @hamama/app-customer test -- voice`.

## Dev Notes

### BMAD Discovery Summary

- Selected from sprint-status backlog after 12-2.
- Phase-3 feature — must coexist with all MVP, Phase-2, accessibility, and admin flows.

### Architecture Guardrails

- All routes under `/api/v1/`, `CustomerGuard`-protected, `{ data: T }` envelope.
- No external NLP/AI service. Deterministic in-process Arabic normalizer + lexicon. This is not an ML model — it must be testable offline and produce stable confidence scores.
- Multi-tenancy: parsing always scoped by `neighborhoodId`. Never propose products outside the customer's active neighborhood.
- Cart-first rule: voice flow ends with a review screen that mutates the existing Zustand cart only after explicit confirmation (mirrors Story 12.2 review pattern).
- Compliance: Egypt Data Protection Law 151/2020 (NFR-02.7). Do not store raw audio; do not log transcript content.

### Existing Codebase Context

- Search screen: `apps/customer/app/(home)/search.tsx` (Story 3.4) — destination for low-confidence fallback. It already accepts an initial query param.
- Cart store: `apps/customer/store/cart-store.ts` — use existing `addItem()`.
- PostHog client: initialized in `apps/customer/app/_layout.tsx`. Event payload conventions established in Story 12.1.
- Sentry config: `apps/customer/lib/sentry.ts` — ensure beforeSend strips any voice payload defensively.

### Prior Story Intelligence

- Story 3.4 — Arabic search filters and visibility predicates.
- Story 12.1 — privacy-safe analytics payload patterns (no PII, no transcript).
- Story 12.2 — review-before-mutate pattern for bulk cart additions.

### UX and Copy Notes

- All copy Arabic Egyptian.
  - Permission modal: `اسمحلنا نسمعك علشان نفهم طلبك`
  - Listening state: `بسمعك دلوقتي...`
  - Empty parse: `معرفناش نفهم — جرب تكتب`
  - Confirm CTA: `أضف للعربية`
- Tap targets ≥ 48dp; mic button 80dp with pulsing animation while listening.
- TalkBack labels in Arabic for all controls (NFR-05.4, UX-DR20).
- High-contrast and dynamic font scaling honored (Stories 10.1, 10.2).

### Deferred Work Check

- True deep-learning ASR, custom Arabic LM, full sentence parsing, dialect-aware grammar trees — out of scope.
- Voice-driven checkout (paying by voice) — out of scope. Voice flow stops at cart.

### Testing Guidance

- Backend: `pnpm --filter @hamama/backend-api test -- voice`.
- Customer: `pnpm --filter @hamama/app-customer test -- voice`.
- Manual smoke: device test on Android (NFR-06.1) and iOS (NFR-06.2) — emulator mic varies.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 12.3: Arabic Voice Ordering]
- [Source: _bmad-output/planning-artifacts/prd.md#Phase 3 Voice Ordering]
- [Source: _bmad-output/planning-artifacts/architecture.md#Mobile framework]
- [Source: _bmad-output/implementation-artifacts/3-4-product-search-across-all-neighborhood-merchants.md]
- [Source: _bmad-output/implementation-artifacts/12-1-ai-smart-recommendations.md]
- [Source: _bmad-output/implementation-artifacts/12-2-recipe-to-cart-bundles.md]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6 (GitHub Copilot)

### Debug Log References

N/A — no runtime errors during implementation.

### Completion Notes List

- Fixed `tokenToNumber` bug: checked lexicon BEFORE stripping leading و, so واحد→1 works correctly.
- `expo-speech-recognition` mock uses `__esModule: true` for correct default-import resolution in Jest.
- `@testing-library/react-native` mock updated to support `wrapper` option in `renderHook`.
- Sentry `beforeSend` deletes `event.request?.data?.transcript` (typed as `Record<string, unknown>`) to prevent transcript leakage in error reports.
- PostHog analytics use `usePostHog()` hook (not global); payload carries no PII/transcript.
- Arabic normalizer is fully deterministic and in-process — no external NLP service.

### File List

- `packages/shared-types/src/voice-order.types.ts` (new)
- `packages/shared-types/src/index.ts` (modified — added voice-order exports)
- `backend/api/src/modules/voice-orders/voice-orders.module.ts` (new)
- `backend/api/src/modules/voice-orders/voice-orders.controller.ts` (new)
- `backend/api/src/modules/voice-orders/voice-orders.service.ts` (new)
- `backend/api/src/modules/voice-orders/voice-orders.repository.ts` (new)
- `backend/api/src/modules/voice-orders/dto/parse-voice-order.dto.ts` (new)
- `backend/api/src/modules/voice-orders/__tests__/voice-orders.service.spec.ts` (new — 34 tests)
- `backend/api/src/app.module.ts` (modified — registered VoiceOrdersModule)
- `packages/api-client/src/index.ts` (modified — added parseVoiceOrder)
- `apps/customer/constants/query-keys.ts` (modified — added VOICE_ORDER_MUTATION_KEY)
- `apps/customer/hooks/useVoiceOrder.ts` (new)
- `apps/customer/hooks/__tests__/useVoiceOrder.test.ts` (new — 5 tests)
- `apps/customer/app/(home)/voice-order.tsx` (new)
- `apps/customer/app/(home)/search.tsx` (modified — voiceFallback banner)
- `apps/customer/app/_layout.tsx` (modified — Sentry beforeSend strips transcript)
- `apps/customer/package.json` (modified — added expo-speech-recognition dep + jest config)
- `apps/customer/__mocks__/expo-speech-recognition.js` (new)
- `apps/customer/__mocks__/@testing-library/react-native.js` (modified — wrapper support in renderHook)
