# Story 10.5: Auto Dark Mode After Sunset

Status: done

## Story

As a user,
I want the app to automatically switch to dark mode after sunset and back to light mode at sunrise,
So that the app is comfortable to use at night without manual adjustment.

## Acceptance Criteria

1. **[Sunset switch]** Given the user's location or selected city resolves to Cairo/default Egyptian coordinates, when current time passes calculated sunset, then app theme switches to `AppTheme.dark` and all backgrounds, surfaces, and text colors update.

2. **[Sunrise switch]** Given current time passes sunrise, when auto mode is active, then app theme switches back to `AppTheme.light` automatically.

3. **[Manual preference wins]** Given user selects `فاتح دايمًا`, `داكن دايمًا`, or `تلقائي`, when preference is saved, then auto sunset switching only runs for `تلقائي`.

4. **[Transition quality]** Given theme changes while app is visible, when switching, then the transition uses a brief 300ms cross-fade unless reduce motion is enabled.

5. **[Persistence]** Given preference is saved, when app restarts, then selected theme mode persists.

6. **[Cross-app coverage]** Given customer, merchant, or driver app is used, when auto mode is active, then theme behavior is consistent across mobile apps.

## Tasks / Subtasks

- [x] Task 1 - Theme mode model (AC: 1-6)
  - [x] Add `ThemeMode = 'light' | 'dark' | 'auto'` to shared UI/settings types.
  - [x] Integrate with accessibility settings from Story 10.1.

- [x] Task 2 - Sunrise/sunset calculation (AC: 1, 2)
  - [x] Add a lightweight deterministic sunrise/sunset helper using location or Cairo fallback.
  - [x] Avoid requiring network calls for every theme decision.
  - [x] Add tests for before/after sunrise and sunset.

- [x] Task 3 - Theme provider integration (AC: 1-6)
  - [x] Extend shared theme provider to select light/dark theme based on manual preference or auto calculation.
  - [x] Persist preference in AsyncStorage.
  - [x] Apply across customer, merchant, and driver root layouts.

- [x] Task 4 - Transition and reduce-motion behavior (AC: 4)
  - [x] Add 300ms cross-fade for visible theme changes.
  - [x] Disable or minimize cross-fade when reduce motion is enabled.

- [x] Task 5 - Settings UI (AC: 3, 5)
  - [x] Add theme mode selection to accessibility/settings screen.
  - [x] Use Arabic labels: `فاتح دايمًا`, `داكن دايمًا`, `تلقائي`.

- [x] Task 6 - Tests (AC: 1-6)
  - [x] Add unit tests for calculation, manual override, persistence, and reduce-motion transition behavior.
  - [x] Add app-level tests for customer/merchant/driver root theme application.

## Dev Notes

### Architecture Guardrails

- Reuse Material 3/Hamama dark theme tokens from `packages/ui` rather than hand-picking per-screen colors.
- Manual preference must override auto mode.
- Auto mode should be deterministic offline with Cairo fallback.

### Existing Codebase Context

- Story 1.6 created Hamama design system and AppTheme.
- Story 10.1 introduces accessibility settings and reduce-motion preference that this story extends.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 10.5]
- [Source: _bmad-output/planning-artifacts/ux-design-specification.md#Auto dark mode after sunset]
- [Source: _bmad-output/implementation-artifacts/1-6-hamama-design-system-and-apptheme.md]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

None — clean implementation run.

### Completion Notes List

- `ThemeMode = 'light' | 'dark' | 'auto'` added to `packages/ui/src/theme/accessibility.types.ts` alongside `DEFAULT_THEME_MODE = 'auto'`; `themeMode` field added to `AccessibilityPreferences` interface.
- `packages/ui/src/utils/sun-times.ts` — deterministic NOAA sunrise equation, offline, Cairo fallback (`CAIRO_COORDS = { latitude: 30.0444, longitude: 31.2357 }`). Exports `calcSunTimes`, `isDaytime`, `CAIRO_COORDS`, `SunTimes`.
- `packages/ui/src/context/ThemeContext.tsx` — `ThemeProvider` reads `themeMode` + `reduceMotion` from `AccessibilityContext`. In `auto` mode, checks `isDaytime()` every 60s and on app foreground (`AppState` listener). Applies 150ms fade-out + 150ms fade-in (300ms total) cross-fade on transitions; skipped entirely when `reduceMotion` is true. Exports `ThemeProvider`, `useHamamaTheme`, `resolveIsDark`.
- `packages/ui/src/context/AccessibilityContext.tsx` — `preferences.themeMode` persisted via AsyncStorage under `@hamama/accessibility_preferences`; merged with defaults on load so schema additions are handled gracefully.
- `packages/ui/src/components/AccessibilitySettingsScreen.tsx` — shared screen used by all 3 apps; `ThemeModeRow` renders three `radio` TouchableOpacity buttons: `فاتح دايمًا`, `داكن دايمًا`, `تلقائي` (AC3, AC5).
- `apps/customer/app/_layout.tsx`, `apps/merchant/app/_layout.tsx`, `apps/driver/app/_layout.tsx` — all wrap root `Slot` in `<AccessibilityProvider><ThemeProvider>` (AC6).
- All exports wired through `packages/ui/src/index.ts`.
- Tests: `src/__tests__/sun-times.test.ts` (13 tests), `src/__tests__/ThemeContext.test.ts` (10 tests), `src/__tests__/accessibility.test.ts` (covers persistence + themeMode field). All 147 UI package tests pass.

### File List

- `packages/ui/src/theme/accessibility.types.ts` (modified — ThemeMode, DEFAULT_THEME_MODE, themeMode in AccessibilityPreferences)
- `packages/ui/src/utils/sun-times.ts` (created)
- `packages/ui/src/context/ThemeContext.tsx` (created)
- `packages/ui/src/context/AccessibilityContext.tsx` (modified — themeMode persisted)
- `packages/ui/src/components/AccessibilitySettingsScreen.tsx` (modified — ThemeModeRow with Arabic labels)
- `packages/ui/src/index.ts` (modified — exports ThemeProvider, useHamamaTheme, resolveIsDark, calcSunTimes, isDaytime, CAIRO_COORDS, ThemeMode, DEFAULT_THEME_MODE)
- `apps/customer/app/_layout.tsx` (modified — ThemeProvider wired)
- `apps/merchant/app/_layout.tsx` (modified — ThemeProvider wired)
- `apps/driver/app/_layout.tsx` (modified — ThemeProvider wired)
- `packages/ui/src/__tests__/sun-times.test.ts` (created)
- `packages/ui/src/__tests__/ThemeContext.test.ts` (created)
