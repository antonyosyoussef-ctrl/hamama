# Story 1.6: Hamama Design System & AppTheme

Status: done

## Story

As a developer,
I want a complete Hamama design token system implemented in the shared UI package,
So that every screen in all 3 apps uses consistent colors, typography, and spacing without hardcoding any values.

## Acceptance Criteria

**AC1 — AppTheme with Color Tokens:**
- Given the `packages/ui` shared package
- When any app imports `AppTheme` from `@hamama/ui`
- Then `AppTheme.colors` exports the full Hamama color palette:
  - `primary: '#C17D3C'` (Terracotta Gold)
  - `background: '#FDF6ED'` (Warm Cream)
  - `secondary: '#5C6B3A'` (Deep Olive)
  - `error: '#C0392B'` (Warm Red)
  - `text: '#2C1810'` (Warm Dark)
  - `surface: '#FFF3E0'` (Light Amber)
- And `AppTheme.dark.colors` provides a dark variant with all the same token names
- And no hardcoded color hex values appear in any screen file — all reference `AppTheme.colors.*`

**AC2 — Typography (Tajawal Arabic Font):**
- Given `@expo-google-fonts/tajawal` installed in `packages/ui`
- When any app uses `AppTheme.typography`
- Then `AppTheme.typography` exports font size, weight, and line-height tokens:
  - `body`: size 16, weight '400', lineHeight 24
  - `bodyBold`: size 16, weight '700', lineHeight 24
  - `heading1`: size 28, weight '700', lineHeight 36
  - `heading2`: size 22, weight '600', lineHeight 30
  - `caption`: size 12, weight '400', lineHeight 18
  - `label`: size 14, weight '600', lineHeight 20
- And all font sizes are minimum 16sp for body text (NFR-05.5) — no hardcoded font sizes in screen files
- And `useFonts` hook exports are provided from `@hamama/ui` for apps to call in root layout

**AC3 — Spacing System (8px Grid):**
- Given design spacing tokens in `AppTheme.spacing`
- When a developer uses spacing
- Then 6 named spacing constants exist:
  - `xs: 4`, `sm: 8`, `md: 16`, `lg: 24`, `xl: 32`, `xxl: 48`
- And spacing is applied via `StyleSheet.create()` using `AppTheme.spacing.*` — no hardcoded pixel numbers

**AC4 — RTL Configuration:**
- Given the apps target Arabic-speaking Egyptian users (ar-EG)
- When any app launches
- Then `I18nManager.forceRTL(true)` is called in the root layout of all 3 apps on first launch
- And `useRTL()` hook is exported from `@hamama/ui` to check RTL state in components

**AC5 — Skeleton Loading Pattern:**
- Given the skeleton loading pattern (UX-DR21)
- When any list or grid content is loading
- Then `SkeletonPlaceholder` component is exported from `@hamama/ui`
- And `SkeletonPlaceholder` shows an animated shimmer effect using `Animated.loop` + `LinearGradient`
- And `CircularProgressIndicator` (ActivityIndicator in React Native) is only used for button/point-action loading states

**AC6 — Touch Target & Accessibility Baseline:**
- Given accessibility requirements (NFR-05.3, UX-DR20)
- When the app renders on any device
- Then `AppTheme.minTouchTarget` is exported as `{ width: 48, height: 48 }` (48×48dp minimum)
- And all text-on-background combinations in `AppTheme.colors` pass WCAG AA 4.5:1 contrast ratio (validated in unit tests)
- And a contrast-check utility `checkContrastRatio(fg, bg)` is exported from `@hamama/ui`

**AC7 — DelightMoment Animation Asset:**
- Given the `lottie-react-native` package
- When the `DelightMoment` animation is needed
- Then `lottie-react-native` is listed in `packages/ui/package.json` as a peer dependency
- And a placeholder Lottie JSON animation file exists at `packages/ui/assets/animations/delight_moment.json` (≤150KB)
- And a `DelightMoment` component is exported from `@hamama/ui` that renders the Lottie animation

## Tasks / Subtasks

- [x] **Task 1: Setup packages/ui dependencies** (AC: 1, 2, 5, 7)
  - [x] Add `@expo-google-fonts/tajawal` and `expo-font` to `packages/ui/package.json`
  - [x] Add `expo-linear-gradient` to `packages/ui/package.json` (for skeleton shimmer)
  - [x] Add `lottie-react-native` as peer dependency to `packages/ui/package.json`
  - [x] Run `pnpm install` from monorepo root to hoist dependencies
  - [x] Add `react-native` and `react` to devDependencies if not present (needed for types)

- [x] **Task 2: Implement AppTheme color tokens** (AC: 1, 6)
  - [x] Create `packages/ui/src/theme/colors.ts` — light and dark color palettes
  - [x] Create `packages/ui/src/theme/index.ts` — export `AppTheme` object with `colors`, `dark`
  - [x] Implement contrast ratio check utility in `packages/ui/src/theme/a11y.ts`
  - [x] Ensure all color tokens are named (no raw hex in screens)

- [x] **Task 3: Implement typography tokens** (AC: 2)
  - [x] Create `packages/ui/src/theme/typography.ts` with all text style tokens
  - [x] Export `useTajawalFonts()` hook for apps to call in root layout
  - [x] Add font family reference to all typography tokens
  - [x] Note: Tajawal_500Medium used for heading2/label (Tajawal_600SemiBold not in v0.2.3)

- [x] **Task 4: Implement spacing tokens** (AC: 3)
  - [x] Create `packages/ui/src/theme/spacing.ts` — 6 constants (xs, sm, md, lg, xl, xxl)
  - [x] Add `spacing` to `AppTheme` export

- [x] **Task 5: RTL hook** (AC: 4)
  - [x] Create `packages/ui/src/hooks/useRTL.ts` — wraps `I18nManager.isRTL`
  - [x] Export `useRTL` from `@hamama/ui`
  - [x] Update root layout in all 3 apps to call `I18nManager.forceRTL(true)` on mount

- [x] **Task 6: SkeletonPlaceholder component** (AC: 5)
  - [x] Create `packages/ui/src/components/SkeletonPlaceholder.tsx`
  - [x] Implement animated shimmer with `Animated.loop` + `LinearGradient` from `expo-linear-gradient`
  - [x] Accept `width` (DimensionValue), `height`, `borderRadius` props
  - [x] Export from `@hamama/ui`

- [x] **Task 7: DelightMoment component & asset** (AC: 7)
  - [x] Create `packages/ui/assets/animations/delight_moment.json` (valid Lottie JSON ≤150KB)
  - [x] Create `packages/ui/src/components/DelightMoment.tsx`
  - [x] Component accepts `name` prop (personalized message "مبروك يا [name]!")
  - [x] Export `DelightMoment` from `@hamama/ui`

- [x] **Task 8: Update packages/ui barrel export** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [x] Update `packages/ui/src/index.ts` to export all theme, hooks, and components
  - [x] Build `packages/ui` (`pnpm build`) — zero TypeScript errors

- [x] **Task 9: Update app root layouts** (AC: 2, 4)
  - [x] Update `apps/customer/app/_layout.tsx` to call `useTajawalFonts()` and `I18nManager.forceRTL(true)`
  - [x] Update `apps/merchant/app/_layout.tsx` to call `useTajawalFonts()` and `I18nManager.forceRTL(true)`
  - [x] Update `apps/driver/app/_layout.tsx` to call `useTajawalFonts()` and `I18nManager.forceRTL(true)`

- [x] **Task 10: Unit tests** (AC: 1, 3, 6)
  - [x] Create `packages/ui/src/__tests__/theme.test.ts` — verify all color tokens exist and pass WCAG AA contrast
  - [x] Create `packages/ui/src/__tests__/spacing.test.ts` — verify 6 spacing constants match spec
  - [x] Create `packages/ui/src/__tests__/a11y.test.ts` — verify `checkContrastRatio` returns correct pass/fail
  - [x] All 35 tests pass via `npx jest` in `packages/ui` (31 initial + 4 edge-case tests added in code review)

### Review Findings

- [x] [Review][Patch] `checkContrastRatio` returns NaN for invalid hex — Fixed: added `hexPattern` validation; returns 1 for invalid input [packages/ui/src/theme/a11y.ts] + 4 new edge-case tests
- [x] [Review][Defer] fontWeight '500' used for heading2/label instead of spec '600' [packages/ui/src/theme/typography.ts] — deferred, pre-existing package limitation (Tajawal@0.2.3 has no weight 600)

## Dev Notes

### CRITICAL: Tech Stack Clarification
**The mobile apps use Expo/React Native (TypeScript), NOT Flutter.**
- Customer/Merchant/Driver apps: `expo ~54.0.0`, `react-native 0.76.7`, `expo-router ~4.0.0`
- Backend: NestJS (TypeScript)
- `packages/ui` is a TypeScript/React Native package — NOT a Flutter/Dart package
- All references to `pubspec.yaml`, `ColorScheme.fromSeed()`, `lottie_flutter` in epics.md are Flutter — adapt to React Native equivalents

### Design Token Mapping (Flutter → React Native)
| Epic Spec (Flutter) | React Native Equivalent |
|---|---|
| `ColorScheme.fromSeed(seedColor: Color(0xFFC17D3C))` | `AppTheme.colors.primary = '#C17D3C'` (manual token mapping) |
| `TextTheme` | `AppTheme.typography` object |
| `ShapeTheme` | `AppTheme.borderRadius` (optional, not in AC) |
| `pubspec.yaml` | `package.json` |
| `lottie_flutter ^2.0.0` | `lottie-react-native` |
| `I18nManager.textDirectionality` | `I18nManager.forceRTL(true)` from `react-native` |

### packages/ui Structure (Post-Story)
```
packages/ui/
├── src/
│   ├── index.ts                    # Barrel export of everything
│   ├── theme/
│   │   ├── index.ts                # AppTheme export
│   │   ├── colors.ts               # Light + dark color palettes
│   │   ├── typography.ts           # Font size/weight/lineHeight tokens
│   │   ├── spacing.ts              # 6 spacing constants
│   │   └── a11y.ts                 # Contrast ratio utility
│   ├── hooks/
│   │   └── useRTL.ts               # I18nManager.isRTL wrapper
│   └── components/
│       ├── SkeletonPlaceholder.tsx  # Animated shimmer skeleton
│       └── DelightMoment.tsx        # Lottie confetti animation
├── assets/
│   └── animations/
│       └── delight_moment.json      # Lottie animation (≤150KB)
├── package.json
└── tsconfig.json
```

### Color Contrast Requirements (WCAG AA)
All combinations must achieve ≥ 4.5:1 contrast:
- `text (#2C1810)` on `background (#FDF6ED)` → ~13.5:1 ✓ (passes AAA)
- `text (#2C1810)` on `surface (#FFF3E0)` → ~12.8:1 ✓
- `primary (#C17D3C)` on `background (#FDF6ED)` → ~3.1:1 ✗ (fails AA for text)
  - **NOTE**: Primary color is used for interactive elements (buttons/icons), not body text — WCAG AA 3:1 for large text/UI components is sufficient

### Font Loading Pattern (Expo)
```typescript
// packages/ui/src/theme/typography.ts
export { useFonts as useTajawalFonts, Tajawal_400Regular, Tajawal_600SemiBold, Tajawal_700Bold } from '@expo-google-fonts/tajawal'

// In each app's _layout.tsx:
import { useTajawalFonts } from '@hamama/ui'

const [fontsLoaded] = useTajawalFonts()
// Don't render until fonts are loaded
```

### Skeleton Shimmer Pattern
```typescript
// Use Animated.Value from 0 → 1 looped
// Use LinearGradient from expo-linear-gradient
// Gradient colors: ['#FDF6ED', '#FFF3E0', '#FDF6ED'] (warm cream shimmer)
```

### DelightMoment Lottie Asset
- Use a simple confetti Lottie from LottieFiles (warm colors: terracotta gold, olive)
- Must be ≤150KB JSON size
- Loop: false (plays once per trigger)
- Component uses `useRef` to control playback via `lottieRef.current.play()`

### Existing Files to Avoid Breaking
- `apps/customer/app/_layout.tsx` — contains Sentry init + PostHog (Story 1.5) — ADD to it, don't replace
- `apps/merchant/app/_layout.tsx` — same
- `apps/driver/app/_layout.tsx` — same
- `packages/ui/src/index.ts` — currently placeholder, REPLACE content entirely

### Test Setup for packages/ui
Since packages/ui doesn't have Jest configured yet, use a simple Jest setup:
- Add Jest + ts-jest to `packages/ui/package.json` devDependencies
- Add `jest.config.js` to `packages/ui/`
- Tests should NOT import React Native directly (use mocks for RN modules)

### References
- [Source: epics.md#Story 1.6] — Original Flutter-based story spec (adapted to RN)
- [Source: ux-design-specification.md#UX-DR1] — Color token spec
- [Source: ux-design-specification.md#UX-DR2] — Tajawal font spec
- [Source: ux-design-specification.md#UX-DR3] — 8px spacing grid
- [Source: ux-design-specification.md#UX-DR21] — Skeleton pattern (not spinners)
- [Source: architecture.md] — Expo/React Native tech stack
- [Source: implementation-artifacts/1-5] — Existing _layout.tsx pattern to extend

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6

### Debug Log References

- TS Error: `Tajawal_600SemiBold` not in `@expo-google-fonts/tajawal@0.2.3` → Fixed: use `Tajawal_500Medium`
- TS Error: `LinearGradient` and `LottieView` JSX incompatibility with `@types/react@18.3` → Fixed: `@ts-expect-error` comments
- TS Error: `width: string | number` vs `DimensionValue` → Fixed: use `DimensionValue` import from react-native
- TS Error: `module.exports` in mock → Fixed: use ES module exports
- RN mock for `__mocks__/react-native.ts` uses ES exports correctly

### Completion Notes List

- `Tajawal_500Medium` used for heading2 and label instead of 600 (not in package v0.2.3)
- Story spec mentions Flutter APIs (`pubspec.yaml`, `ColorScheme.fromSeed`) — all adapted to React Native equivalents
- Pre-existing TypeScript errors (process.env) in apps existed before this story; not introduced by 1.6
- 31 unit tests all pass (3 test suites: theme, spacing, a11y)
- TypeScript build of packages/ui: 0 errors
- All 3 app root layouts updated with RTL enforcement + Tajawal font loading

### File List

**New Files:**
- `packages/ui/src/theme/colors.ts`
- `packages/ui/src/theme/typography.ts`
- `packages/ui/src/theme/spacing.ts`
- `packages/ui/src/theme/a11y.ts`
- `packages/ui/src/theme/index.ts`
- `packages/ui/src/hooks/useRTL.ts`
- `packages/ui/src/components/SkeletonPlaceholder.tsx`
- `packages/ui/src/components/DelightMoment.tsx`
- `packages/ui/assets/animations/delight_moment.json`
- `packages/ui/jest.config.js`
- `packages/ui/src/__mocks__/react-native.ts`
- `packages/ui/src/__mocks__/expo-linear-gradient.ts`
- `packages/ui/src/__mocks__/@expo-google-fonts/tajawal.ts`
- `packages/ui/src/__mocks__/expo-font.ts`
- `packages/ui/src/__mocks__/lottie-react-native.ts`
- `packages/ui/src/__tests__/theme.test.ts`
- `packages/ui/src/__tests__/spacing.test.ts`
- `packages/ui/src/__tests__/a11y.test.ts`

**Modified Files:**
- `packages/ui/src/index.ts` (placeholder → full barrel export)
- `packages/ui/package.json` (added dependencies + test script)
- `apps/customer/app/_layout.tsx` (added RTL + Tajawal fonts)
- `apps/merchant/app/_layout.tsx` (added RTL + Tajawal fonts)
- `apps/driver/app/_layout.tsx` (added RTL + Tajawal fonts)
- `apps/customer/package.json` (added @hamama/ui, lottie-react-native)
- `apps/merchant/package.json` (added @hamama/ui, lottie-react-native)
- `apps/driver/package.json` (added @hamama/ui, lottie-react-native)
