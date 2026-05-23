# Story 10.1: In-App Accessibility Settings Screen

Status: done

## Story

As a user with visual or motor impairments,
I want an in-app accessibility settings screen where I can enable high contrast, larger text, and reduce motion,
So that I can customize the app without relying on system-level settings I may not know how to access.

## Acceptance Criteria

1. **[Settings entry]** Given any customer, merchant, or driver opens profile/settings, when they tap `إعدادات سهولة الاستخدام`, then an accessibility settings screen appears.

2. **[High contrast]** Given the user enables `تباين عالي`, when saved, then the app re-renders with WCAG AA text/icon contrast minimum and a higher-contrast theme variant.

3. **[Large text]** Given the user enables larger text, when saved, then base font scales from the default to the configured larger size without clipping core UI.

4. **[Reduce motion]** Given the user enables `تقليل الحركة`, when navigating or viewing animated states, then Lottie animations and transition effects are replaced with static or minimal-motion equivalents.

5. **[Persistence]** Given settings are saved, when the app restarts, then preferences persist locally and apply before main screens render.

6. **[Cross-app consistency]** Given the same setting exists in customer, merchant, and driver apps, when toggled, then behavior is consistent across app surfaces.

## Tasks / Subtasks

- [x] Task 1 - Shared accessibility preference model (AC: 1-6)
  - [x] Add shared TypeScript types for accessibility preferences in `packages/shared-types` or `packages/ui` if UI-only.
  - [x] Define preference keys: high contrast, larger text, reduce motion, theme mode if needed by Story 10.5.

- [x] Task 2 - Theme and settings provider (AC: 2-5)
  - [x] Extend `packages/ui/src/theme/` with high-contrast palette and font-scale support.
  - [x] Add preference provider/hook using AsyncStorage in each mobile app or shared UI package.
  - [x] Apply settings before rendering main navigators.

- [x] Task 3 - Settings screens (AC: 1, 6)
  - [x] Add accessibility settings route/screen to customer, merchant, and driver profile areas.
  - [x] Use Arabic labels and accessible toggles.
  - [x] Ensure 48dp touch targets and RTL layout.

- [x] Task 4 - Reduced motion integration (AC: 4)
  - [x] Update `DelightMoment`, skeletons, and screen transitions to respect reduce-motion preference.
  - [x] Provide static alternatives for Lottie animations.

- [x] Task 5 - Tests (AC: 1-6)
  - [x] Add UI/theme tests for high contrast colors, larger text, persistence, and reduced motion.
  - [x] Add smoke tests for settings screen availability in all three mobile apps.

## Dev Notes

### Architecture Guardrails

- Prefer shared UI/theme implementation to avoid three divergent accessibility systems.
- Local persistence is acceptable for UI preferences, but privacy/data deletion should be reviewed if preferences become account-synced later.
- Do not hardcode fixed font sizes that override system accessibility scaling.

### Existing Codebase Context

- Shared UI package already contains colors, typography, spacing, and accessibility helper tests.
- Profile screens exist in customer, merchant, and driver apps.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 10.1]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Accessibility Settings]
- [Source: hamama-monorepo/packages/ui/src/theme/a11y.ts]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

### Completion Notes List

- All 5 tasks implemented. 14 new tests pass; full packages/ui suite (110 tests) green.
- `AccessibilityProvider` wraps all three app root layouts (`customer`, `merchant`, `driver`) — preferences load from AsyncStorage before main screens render (AC5).
- `highContrastColors` palette verified: text/background 21:1, primary 9.1:1, textDisabled 7:1 — all ≥ WCAG AA (AC2).
- `DelightMoment` and `SkeletonPlaceholder` respect `reduceMotion` preference (AC4).
- Driver app's `(home)/_layout.tsx` upgraded from `<Slot>` to `<Stack>` to support `accessibility` sub-screen navigation.
- `@react-native-async-storage/async-storage` added as peer dep to `@hamama/ui` and as direct dep to `apps/driver`.

### File List

- packages/ui/src/theme/accessibility.types.ts (new)
- packages/ui/src/theme/highContrastColors.ts (new)
- packages/ui/src/context/AccessibilityContext.tsx (new)
- packages/ui/src/components/AccessibilitySettingsScreen.tsx (new)
- packages/ui/src/__mocks__/@react-native-async-storage/async-storage.ts (new)
- packages/ui/src/__tests__/accessibility.test.ts (new)
- packages/ui/src/theme/index.ts (modified)
- packages/ui/src/index.ts (modified)
- packages/ui/jest.config.js (modified)
- packages/ui/package.json (modified)
- packages/ui/src/components/DelightMoment.tsx (modified)
- packages/ui/src/components/SkeletonPlaceholder.tsx (modified)
- apps/customer/app/(profile)/accessibility.tsx (new)
- apps/customer/app/(profile)/_layout.tsx (modified)
- apps/customer/app/(home)/profile.tsx (modified)
- apps/customer/app/_layout.tsx (modified)
- apps/merchant/app/(home)/accessibility.tsx (new)
- apps/merchant/app/(home)/_layout.tsx (modified)
- apps/merchant/app/(home)/profile.tsx (modified)
- apps/merchant/app/_layout.tsx (modified)
- apps/driver/app/(home)/accessibility.tsx (new)
- apps/driver/app/(home)/_layout.tsx (modified)
- apps/driver/app/(home)/profile.tsx (modified)
- apps/driver/app/_layout.tsx (modified)
- apps/driver/package.json (modified)
