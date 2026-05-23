# Story 15-8: Tajawal SemiBold Font Weight Fix

Status: ready-for-dev

## Story

As a customer, merchant, or driver using the app,
I want headings and labels to render in the correct SemiBold weight (600) as specified in the design system,
So that the typography matches the Hamama brand specification and text hierarchy is visually clear — resolving the deferred font weight item from Story 1-6.

## Acceptance Criteria

1. **[heading2 renders at 600 weight]** Given any screen that uses `AppTheme.typography.heading2` or `AppTheme.typography.label`, when the text is rendered on both iOS and Android, then the font renders visually as Tajawal SemiBold (600) — not Medium (500).

2. **[Bold (700) weight unchanged]** Given any screen using `AppTheme.typography.heading1` or `AppTheme.typography.button` which use Tajawal Bold (700), then these continue to render correctly — the fix must not regress existing bold weights.

3. **[No font loading flash / FOUC]** Given the app is launched, when fonts are loading, then the splash screen remains visible until fonts are ready (no unstyled text flash on first render).

4. **[All three apps fixed]** Given the customer app, merchant app, and driver app all use the shared design system (`@hamama/design-system` or `@hamama/shared-types` package), then all three apps receive the font weight fix from a single change — no per-app patches.

5. **[Storybook / visual snapshot updated]** Given the typography components are visually verified, then existing component snapshots are updated to reflect the correct 600-weight rendering.

## Tasks / Subtasks

- [ ] Task 1 — Download Tajawal SemiBold TTF
  - [ ] Download `Tajawal-SemiBold.ttf` (weight 600) and `Tajawal-Medium.ttf` (weight 500) from Google Fonts (https://fonts.google.com/specimen/Tajawal)
  - [ ] Place at `packages/design-system/assets/fonts/` (or equivalent shared assets location)
  - [ ] Also confirm `Tajawal-Bold.ttf` (700) and `Tajawal-Regular.ttf` (400) are present

- [ ] Task 2 — Replace `@expo-google-fonts/tajawal` with direct TTF loading
  - [ ] In the shared design system package (or each app's `_layout.tsx`): replace `useFonts` from `@expo-google-fonts/tajawal` with `useFonts` from `expo-font` loading the local TTF files directly
    ```typescript
    import { useFonts } from 'expo-font'
    const [fontsLoaded] = useFonts({
      'Tajawal-Regular':  require('../assets/fonts/Tajawal-Regular.ttf'),
      'Tajawal-Medium':   require('../assets/fonts/Tajawal-Medium.ttf'),
      'Tajawal-SemiBold': require('../assets/fonts/Tajawal-SemiBold.ttf'),
      'Tajawal-Bold':     require('../assets/fonts/Tajawal-Bold.ttf'),
    })
    ```
  - [ ] Remove `@expo-google-fonts/tajawal` dependency from all apps where it was used
  - [ ] Add `expo-font` to any app `package.json` that doesn't already have it

- [ ] Task 3 — Update AppTheme typography
  - [ ] In `packages/design-system/src/AppTheme.ts` (or equivalent):
    - `heading2`: change `fontFamily: 'Tajawal-Medium'` → `fontFamily: 'Tajawal-SemiBold'`
    - `label`: change `fontFamily: 'Tajawal-Medium'` → `fontFamily: 'Tajawal-SemiBold'`
    - Leave `heading1`, `button` → `Tajawal-Bold` (unchanged)
    - Leave `body`, `caption` → `Tajawal-Regular` (unchanged)
  - [ ] Verify all `fontWeight` numeric values are removed — React Native with named font families ignores `fontWeight` (use family name only)

- [ ] Task 4 — Update deferred-work.md
  - [ ] Remove or mark as resolved the font weight deferred item in `_bmad-output/implementation-artifacts/deferred-work.md`

- [ ] Task 5 — Tests / verification
  - [ ] `app-theme.spec.ts` — assert `typography.heading2.fontFamily === 'Tajawal-SemiBold'`; assert `typography.label.fontFamily === 'Tajawal-SemiBold'`; assert `typography.heading1.fontFamily === 'Tajawal-Bold'`
  - [ ] Manual visual check on device/emulator: open any screen with heading2/label text → confirm visual weight difference vs regular body text
  - [ ] Ensure no Metro bundler warnings about missing font assets on startup

## Dev Notes

### Architecture Guardrails
- **Why direct TTF > `@expo-google-fonts`**: The `@expo-google-fonts/tajawal@0.2.3` package only exposes Regular (400), Medium (500), and Bold (700). It does not include SemiBold (600). Direct TTF loading via `expo-font` gives full control over which weights are loaded.
- **React Native font weight behaviour**: On Android, `fontWeight: '600'` with a generic font family may fall back to Bold (700) or Regular (400) — it does NOT interpolate. The only reliable way to get a specific weight is to use the exact font family name that was registered via `useFonts`. Never rely on `fontWeight` alone.
- **iOS vs Android**: Both platforms work correctly when font family names match the registered `useFonts` key. The registered key is arbitrary — `'Tajawal-SemiBold'` is a convention; it could be `'TajawalSemiBold'` — just be consistent.
- **Shared font assets**: If the design system is a shared `packages/` package, fonts can live there and be referenced with relative `require()` paths. If each app bundles independently (common with Expo), copy or symlink the font files into each app's `assets/fonts/` directory and update each app's font loading call. Check current project structure.
- **Splash screen**: The existing `SplashScreen.preventAutoHideAsync()` + `SplashScreen.hideAsync()` after `fontsLoaded` pattern (from Story 1-6) already handles the no-FOUC requirement — ensure this pattern is preserved.
- **Bundle size**: Each TTF is ~50–100KB. Loading 4 weights adds ~300KB to the app bundle — acceptable for a production app.

### Deferred Work Reference
- From `_bmad-output/implementation-artifacts/deferred-work.md`:
  > **[Low] fontWeight '500' used for heading2/label instead of spec '600'** — `@expo-google-fonts/tajawal@0.2.3` does not expose a SemiBold (600) weight.

### Existing Codebase Context
- Design system / AppTheme: `packages/design-system/src/AppTheme.ts` (Story 1-6)
- App layout / font loading: `apps/customer/app/_layout.tsx`, `apps/merchant/app/_layout.tsx`, `apps/driver/app/_layout.tsx` (Story 1-6)

## Dev Agent Record

### Agent Model Used
_to be filled_

### Debug Log References
_to be filled_
