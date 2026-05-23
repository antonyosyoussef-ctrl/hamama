# Story 2.5: Session Persistence & Logout

Status: done

## Story

As a logged-in user (any role),
I want to remain logged in across app restarts without re-entering my OTP,
So that I can open the app and immediately start using it without friction.

## Acceptance Criteria

**AC1 — Session Persistence across App Restarts:**
Given a user who has successfully logged in,
When they close and reopen the app within their 30-day session,
Then they are taken directly to the Home screen for their role — no OTP prompt,
And their role, neighborhood, and profile data are restored from the persisted session.

**AC2 — Explicit Logout with Two-Tap Confirmation:**
Given a user who explicitly taps "تسجيل الخروج" in their profile screen,
When they confirm the logout (two-tap: button + dialog confirmation),
Then the local Firebase session token is cleared,
And on next app open they see the registration/login screen,
And no personal data remains in local storage after logout.

**AC3 — 30-Day Session Expiry:**
Given a session token that has reached 30 days since last sign-in,
When the user opens the app,
Then they are prompted to re-authenticate via OTP,
And after successful re-authentication, a new 30-day session begins.

## Tasks / Subtasks

- [x] Task 1 — Backend: Logout endpoint with Firebase token revocation (AC: 2)
  - [x] Add `logout(uid: string)` method to `auth.service.ts` — calls `admin.auth().revokeRefreshTokens(uid)`
  - [x] Add `POST /api/v1/auth/logout` to `auth.controller.ts` protected by `FirebaseAuthGuard`
  - [x] Add unit test for logout in `auth.service.spec.ts`

- [x] Task 2 — Merchant App: Add Firebase + async storage packages (AC: 1)
  - [x] Add `firebase`, `@react-native-async-storage/async-storage` to `apps/merchant/package.json`
  - [x] Create `apps/merchant/lib/firebase.ts` — Firebase client SDK initialization

- [x] Task 3 — Merchant App: Session persistence in layout (AC: 1, 3)
  - [x] Update `apps/merchant/app/_layout.tsx` — add `onAuthStateChanged` + 30-day expiry check
  - [x] Route unauthenticated users to `/(auth)/login`, authenticated to `/(home)`

- [x] Task 4 — Merchant App: Home screen placeholder (AC: 1)
  - [x] Create `apps/merchant/app/(home)/_layout.tsx` — Stack layout
  - [x] Create `apps/merchant/app/(home)/index.tsx` — Arabic welcome placeholder

- [x] Task 5 — Merchant App: Profile screen with logout (AC: 2)
  - [x] Create `apps/merchant/app/(home)/profile.tsx` — two-tap logout flow with Arabic dialog

- [x] Task 6 — Customer App: Home screen placeholder (AC: 1)
  - [x] Create `apps/customer/app/(home)/_layout.tsx` — Stack layout
  - [x] Create `apps/customer/app/(home)/index.tsx` — Arabic welcome placeholder

- [x] Task 7 — Customer App: Profile screen with logout + 30-day check (AC: 2, 3)
  - [x] Update `apps/customer/app/_layout.tsx` — add 30-day session expiry check using `user.metadata.lastSignInTime`
  - [x] Create `apps/customer/app/(home)/profile.tsx` — two-tap logout flow with Arabic dialog

- [x] Task 8 — Driver App: Profile screen with logout + 30-day check (AC: 2, 3)
  - [x] Update `apps/driver/app/_layout.tsx` — add 30-day session expiry check
  - [x] Create `apps/driver/app/(home)/profile.tsx` — two-tap logout flow with Arabic dialog

- [x] Task 9 — Tests: Backend logout unit test (AC: 2)
  - [x] Create/update `backend/api/src/modules/auth/__tests__/auth.service.spec.ts` — add logout test

## Dev Notes

### Architecture Overview — Session Persistence & Logout Flow

```
Mobile App                                     Backend API                    Firebase Auth
     │                                               │                               │
     │  [App starts]                                 │                               │
     │  onAuthStateChanged fires                     │                               │
     │  ├─ user == null → navigate /(auth)/login     │                               │
     │  └─ user != null                              │                               │
     │       ├─ check lastSignInTime > 30 days?      │                               │
     │       │   YES → signOut() → /(auth)/login     │                               │
     │       └─   NO → navigate /(home)              │                               │
     │                                               │                               │
     │  [Profile screen: "تسجيل الخروج" tap]        │                               │
     │  show Alert.alert confirmation dialog         │                               │
     │  [User confirms]                              │                               │
     │  POST /api/v1/auth/logout                     │                               │
     │  Authorization: Bearer <ID token>  ─────────>│                               │
     │                                               │── admin.auth()                │
     │                                               │   .revokeRefreshTokens(uid) ─>│
     │                                               │<── refresh tokens revoked     │
     │<── { data: { loggedOut: true } } ─────────────│                               │
     │                                               │                               │
     │  getAuth().signOut() — clears local session   │                               │
     │  navigate → /(auth)/login                     │                               │
```

### Key Technical Decisions

1. **Firebase `lastSignInTime` for 30-day check** — `user.metadata.lastSignInTime` is set by Firebase on each `signInWithCustomToken()` call. No AsyncStorage needed — Firebase itself records the last authentication event.

2. **Server-side token revocation** — `POST /api/v1/auth/logout` calls `admin.auth().revokeRefreshTokens(uid)`. This ensures the session is invalidated even if the app is compromised. The client then calls `signOut()` to clear local state.

3. **Two-tap logout UX** — First tap shows `Alert.alert` with Arabic confirmation. Second tap (confirm button) triggers the logout sequence. This matches the UX spec `UX-DR22` (single-action-per-screen).

4. **Merchant app Firebase init** — The merchant app currently has no Firebase. Add `firebase` package + `initializeApp` in `lib/firebase.ts`, identical to customer/driver apps.

5. **No data persists post-logout** — Firebase `signOut()` automatically clears all auth-scoped tokens from the Firebase SDK's internal storage. No additional cleanup needed for MVP.

6. **Home screen placeholders** — Customer and Merchant apps need `/(home)` folders for the router to resolve the post-login destination. Full home screen implementations are in Epics 3+ (customer) and 5+ (merchant).

### Existing Code Patterns

- All apps use `onAuthStateChanged(getAuth(), callback)` for session detection (customer: 2.2, driver: 2.3)
- Firebase `signInWithCustomToken` is called in each app's `otp.tsx` after successful OTP verification
- `user.metadata.lastSignInTime` is a standard Firebase `UserMetadata` field — no extra backend needed
- All controllers protect endpoints with `@UseGuards(CustomerGuard)` / `@UseGuards(FirebaseAuthGuard)` etc.
- Backend returns `{ data: T }` wrapper pattern consistently

### Files Changed / Created

Backend:
- `backend/api/src/modules/auth/auth.service.ts` (modified — add `logout()`)
- `backend/api/src/modules/auth/auth.controller.ts` (modified — add `POST /logout`)
- `backend/api/src/modules/auth/__tests__/auth.service.spec.ts` (created)

Merchant App:
- `apps/merchant/package.json` (modified — add firebase + async-storage)
- `apps/merchant/lib/firebase.ts` (created)
- `apps/merchant/app/_layout.tsx` (modified — add session persistence)
- `apps/merchant/app/(home)/_layout.tsx` (created)
- `apps/merchant/app/(home)/index.tsx` (created)
- `apps/merchant/app/(home)/profile.tsx` (created)

Customer App:
- `apps/customer/app/_layout.tsx` (modified — add 30-day check)
- `apps/customer/app/(home)/_layout.tsx` (created)
- `apps/customer/app/(home)/index.tsx` (created)
- `apps/customer/app/(home)/profile.tsx` (created)

Driver App:
- `apps/driver/app/_layout.tsx` (modified — add 30-day check)
- `apps/driver/app/(home)/profile.tsx` (created)

## Dev Agent Record

### Implementation Plan

Story 2-5 adds the full session lifecycle for all three mobile apps:
1. Merchant app gets Firebase auth + persistent session (missing from Stories 2.1–2.4)
2. All apps get 30-day session expiry using `user.metadata.lastSignInTime`
3. All apps get a profile screen with two-tap Arabic logout
4. Backend gets a `POST /api/v1/auth/logout` endpoint for server-side token revocation

### Debug Log

| Date | Task | Note |
|------|------|------|
| 2026-04-13 | Task 1 | Backend logout endpoint added — `auth.service.logout()` + `POST /api/v1/auth/logout` with `FirebaseAuthGuard` |
| 2026-04-13 | Task 2 | Merchant app: `firebase` + `@react-native-async-storage/async-storage` added to package.json, `lib/firebase.ts` created |
| 2026-04-13 | Task 3 | Merchant `_layout.tsx` updated with `onAuthStateChanged` + 30-day expiry using `user.metadata.lastSignInTime` |
| 2026-04-13 | Task 4 | Merchant `(home)/_layout.tsx` + `(home)/index.tsx` created |
| 2026-04-13 | Task 5 | Merchant `(home)/profile.tsx` — two-tap Arabic logout dialog created |
| 2026-04-13 | Task 6 | Customer `(home)/_layout.tsx` + `(home)/index.tsx` created |
| 2026-04-13 | Task 7 | Customer `_layout.tsx` updated with 30-day check; `(home)/profile.tsx` created |
| 2026-04-13 | Task 8 | Driver `_layout.tsx` updated with 30-day check; `(home)/profile.tsx` created |
| 2026-04-13 | Task 9 | `auth.service.spec.ts` — 3 unit tests for logout created |
| 2026-04-29 | Code Review | REQUIRES REWORK → fixed. Customer `_layout.tsx` missing `authChecked` state + render guard (C1), stale `segments` closure in useEffect deps (C2), missing `setAuthChecked` in expiry/valid-session branches (M1/M2). Test `auth.service.spec.ts` called logout twice in one test + `LOCAL_AUTH_MODE=mock` env leaked into test runner (m1). All fixed; logout tests pass 3/3. |

### Completion Notes

- All ACs implemented across all user types (customer, merchant, driver)
- Merchant app now has full Firebase auth integration (was missing from Stories 2.1–2.4)
- 30-day session expiry uses Firebase's built-in `user.metadata.lastSignInTime` — no AsyncStorage needed
- Two-tap logout UX with Arabic confirmation dialog implemented consistently across all 3 apps
- Server-side token revocation via `admin.auth().revokeRefreshTokens()` — best-effort (client signs out even if server call fails)
- No personal data remains post-logout — Firebase `signOut()` clears all auth-scoped tokens automatically

## File List

Backend:
- `backend/api/src/modules/auth/auth.service.ts` (modified — add `logout()`)
- `backend/api/src/modules/auth/auth.controller.ts` (modified — add `POST /logout`)
- `backend/api/src/modules/auth/__tests__/auth.service.spec.ts` (created)

Merchant App:
- `apps/merchant/package.json` (modified — add firebase + async-storage)
- `apps/merchant/lib/firebase.ts` (created)
- `apps/merchant/app/_layout.tsx` (modified — add session persistence + 30-day check)
- `apps/merchant/app/(home)/_layout.tsx` (created)
- `apps/merchant/app/(home)/index.tsx` (created)
- `apps/merchant/app/(home)/profile.tsx` (created)

Customer App:
- `apps/customer/app/_layout.tsx` (modified — add 30-day check + signOut import)
- `apps/customer/app/(home)/_layout.tsx` (created)
- `apps/customer/app/(home)/index.tsx` (created)
- `apps/customer/app/(home)/profile.tsx` (created)

Driver App:
- `apps/driver/app/_layout.tsx` (modified — add 30-day check + signOut import)
- `apps/driver/app/(home)/profile.tsx` (created)

## Change Log

- 2026-04-13: Story 2-5 fully implemented — session persistence + logout for all 3 mobile apps.
  Backend logout endpoint added, Merchant app Firebase integration added, 30-day expiry implemented
  across all apps using `user.metadata.lastSignInTime`, two-tap Arabic logout in all profile screens.
- 2026-04-13: Code review complete — 2 patches applied, 0 items deferred.

## Code Review

### Senior Developer Review (AI) — 2026-04-13

**Tool**: bmad-code-review — full adversarial (Blind Hunter, Edge Case Hunter, Acceptance Auditor)
**Result**: PASSED after patches

### Review Findings

- [x] [Review][Patch] `colors.errorSurface` undefined — not in `HamamaColorPalette`; replaced with inline `'#FEF2F2'` in all 3 profile.tsx files [apps/**/profile.tsx]
- [x] [Review][Patch] Test double-call with `mockRejectedValueOnce` — second assertion would fail; changed to `mockRejectedValue` + reset [auth.service.spec.ts]
