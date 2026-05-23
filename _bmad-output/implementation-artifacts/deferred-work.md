# Deferred Work

## Deferred from: code review of 1-6-hamama-design-system-and-apptheme (2026-04-09)

- **[Low] fontWeight '500' used for heading2/label instead of spec '600'** — ✅ RESOLVED (Story 15-8). Replaced `@expo-google-fonts/tajawal` with direct TTF loading via `expo-font`. `heading2.fontFamily` and `label.fontFamily` now `'Tajawal-SemiBold'` (600). 159 tests pass including 12 new Story-15-8 assertions. Font TTF files must be placed in `packages/ui/src/assets/fonts/` (see README there).

## Deferred from: code review of 2-6-privacy-consent-and-data-deletion (2026-04-13)

- **[Med] Merchant consent screen not implemented** — RESOLVED 2026-05-07.
  - Added `GET /merchant/me/status` backend endpoint (FirebaseAuthGuard only — inactive merchants can call it).
  - `getMerchantStatus()` in `apps/merchant/lib/orders-api.ts`.
  - Created `apps/merchant/app/(consent)/consent.tsx` — merchant-specific PDPL consent screen.
  - Updated `apps/merchant/app/_layout.tsx`: after login, checks `consentGiven` → routes to consent screen, then `isActive` → pending-approval or home.
  - 8 frontend unit tests + 5 backend unit tests added. All pass.
