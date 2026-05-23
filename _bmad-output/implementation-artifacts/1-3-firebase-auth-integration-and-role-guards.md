# Story 1.3: Firebase Auth Integration & Role Guards

Status: done

## Story

As a developer,
I want Firebase Authentication integrated with NestJS and 4 role-based guards,
so that every API endpoint is protected by verified Firebase token role claims — preventing unauthorized access from day one.

## Acceptance Criteria

**AC1 — Firebase Token Verification:**
- Given a Firebase project with Authentication enabled
- When a request arrives at any protected NestJS endpoint
- Then the Firebase token is verified via the Firebase Admin SDK
- And the user's role claim (`customer`, `merchant`, `driver`, `admin`) is extracted from the token
- And requests with invalid or expired tokens receive HTTP 401 with `{ statusCode: 401, message: "Unauthorized", code: "INVALID_TOKEN", timestamp: "..." }`

**AC2 — Role Guards:**
- Given the 4 role guards in `backend/api/src/common/guards/`
- When `@UseGuards(CustomerGuard)` is applied to a controller
- Then only requests with `role: 'customer'` in their Firebase token claims are accepted
- And `MerchantGuard`, `DriverGuard`, and `AdminGuard` each enforce their respective roles
- And guards are applied at the controller level only — never at the method level
- And requests with valid token but wrong role receive HTTP 403

**AC3 — Response Format (Transform & Exception):**
- Given the `transform.interceptor.ts` and `http-exception.filter.ts`
- When any API endpoint returns data
- Then all success responses are wrapped as `{ data: T }` — never raw objects
- And all error responses return `{ statusCode, message, code, timestamp }` structured format
- And all date/time values in responses are ISO 8601 format

**AC4 — CurrentUser Decorator:**
- Given the `current-user.decorator.ts`
- When used inside a controller method
- Then it extracts the authenticated user's `id`, `role`, and `neighborhoodId` from the validated token
- And `neighborhoodId` is available on every request context for multi-tenancy filtering

## Tasks / Subtasks

- [x] **Task 1: Install Firebase Admin SDK and configure module** (AC: 1)
  - [x] Add `firebase-admin` dependency to `backend/api/package.json`
  - [x] Create `backend/api/src/firebase/firebase.module.ts` — `@Global()` module
  - [x] Create `backend/api/src/firebase/firebase.service.ts` — wraps `firebase-admin` App init, verifyIdToken
  - [x] Add `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` to `.env.example`
  - [x] Initialize Firebase Admin with service account from env vars in `FirebaseService.onModuleInit()`
  - [x] Import `FirebaseModule` in `AppModule`

- [x] **Task 2: Create FirebaseAuthGuard** (AC: 1)
  - [x] Create `backend/api/src/common/guards/firebase-auth.guard.ts`
  - [x] Extract Bearer token from `Authorization` header
  - [x] Call `FirebaseService.verifyIdToken()` to validate token
  - [x] Attach decoded token to `request.user` (`{ uid, role, neighborhoodId }`)
  - [x] Throw `UnauthorizedException` with `code: 'INVALID_TOKEN'` on failure
  - [x] Write unit test `backend/api/src/common/guards/__tests__/firebase-auth.guard.spec.ts`

- [x] **Task 3: Create 4 role guards** (AC: 2)
  - [x] Create `backend/api/src/common/guards/customer.guard.ts` — extends `FirebaseAuthGuard`, checks `role === 'customer'`
  - [x] Create `backend/api/src/common/guards/merchant.guard.ts` — checks `role === 'merchant'`
  - [x] Create `backend/api/src/common/guards/driver.guard.ts` — checks `role === 'driver'`
  - [x] Create `backend/api/src/common/guards/admin.guard.ts` — checks `role === 'admin'`
  - [x] Throw `ForbiddenException` with `code: 'FORBIDDEN'` when role is wrong
  - [x] Write unit tests for all 4 role guards

- [x] **Task 4: Create CurrentUser decorator** (AC: 4)
  - [x] Create `backend/api/src/common/decorators/current-user.decorator.ts`
  - [x] Use `createParamDecorator` to extract `request.user` from `ExecutionContext`
  - [x] Return typed `{ uid: string, role: string, neighborhoodId: string }`
  - [x] Write unit test for decorator

- [x] **Task 5: Verify and update response format** (AC: 3)
  - [x] Verify `TransformInterceptor` wraps all responses as `{ data: T }` — confirmed ✓
  - [x] Verify `HttpExceptionFilter` returns `{ statusCode, message, code, timestamp }` with ISO 8601 timestamp ✓
  - [x] Update `HttpExceptionFilter` to extract message from response object (ForbiddenException support) ✓
  - [x] Ensure filter and interceptor are globally registered in `main.ts` — confirmed ✓

- [x] **Task 6: Create guards index barrel file** (AC: 2)
  - [x] Create `backend/api/src/common/guards/index.ts` exporting all 5 guards
  - [x] Create `backend/api/src/common/decorators/index.ts` exporting `CurrentUser`

- [x] **Task 7: Integration test with health endpoint** (AC: 1, 2, 3)
  - [x] Create `backend/api/src/demo-guard.controller.ts` — demo protected endpoint using `@UseGuards(CustomerGuard)` at controller level
  - [x] 39 tests pass: firebase-auth.guard.spec, role-guards.spec, current-user.decorator.spec, http-exception.filter.spec, transform.interceptor.spec
  - [x] All 39 tests pass with `npx jest --no-coverage`

## Dev Notes

### Architecture Requirements
- Firebase Admin SDK initialization: `firebase-admin` v12+
- Service account credentials come from environment variables ONLY — never hardcoded
- `FIREBASE_PRIVATE_KEY` must handle escaped newlines (`\\n` → `\n`) when read from env
- Guards location: `backend/api/src/common/guards/`
- Decorator location: `backend/api/src/common/decorators/`

### Guard Pattern
Role guards EXTEND `FirebaseAuthGuard` — not independent guards. Flow:
1. `FirebaseAuthGuard.canActivate()` verifies token → sets `request.user`
2. Role guard's `canActivate()` calls `super.canActivate()` then checks `request.user.role`

### Token Claims Shape
Firebase custom claims stored by caller (mobile auth flow in Epic 2):
```json
{
  "uid": "firebase-uid-string",
  "role": "customer" | "merchant" | "driver" | "admin",
  "neighborhoodId": "uuid-string"
}
```
For this story, guards can read `decodedToken.role` as a custom claim OR top-level claim.

### Error Codes
| Scenario | HTTP Status | code |
|---|---|---|
| Missing/invalid token | 401 | `INVALID_TOKEN` |
| Valid token, wrong role | 403 | `FORBIDDEN` |
| General server error | 500 | `INTERNAL_ERROR` |

### Testing Strategy
- Unit tests use `jest.spyOn` to mock `FirebaseService.verifyIdToken()`
- No real Firebase credentials needed for tests — full mock-based approach
- Test files in `__tests__/` subdirectory next to source files

### References
- [Source: architecture.md#Decision 4 (Guards)]
- [Source: epics.md#Story 1.3]
- Already implemented: `TransformInterceptor`, `HttpExceptionFilter` — [Source: 1-2-postgresql-database-schema-with-multi-tenancy.md]

## Dev Agent Record

### Agent Model Used
Claude Sonnet 4.6

### Debug Log References
- EPERM error on first pnpm install attempt (Windows file locking) — resolved by running `pnpm install --ignore-scripts` from monorepo root
- firebase-admin added to package.json manually, then installed via pnpm install

### Completion Notes List
- All 4 ACs satisfied
- 39/39 tests pass (7 test suites)
- TypeScript strict mode: 0 errors (`tsc --noEmit`)
- `FIREBASE_PRIVATE_KEY` handles `\\n`→`\n` conversion at runtime in `FirebaseService.onModuleInit()`
- Guards applied at controller level only (per AC2)
- `HttpExceptionFilter` updated to extract `message` from response object for proper 401/403 messages
- Demo controller `demo-guard.controller.ts` shows the guard pattern without modifying existing production code

### File List
- `backend/api/src/firebase/firebase.service.ts` — NEW
- `backend/api/src/firebase/firebase.module.ts` — NEW
- `backend/api/src/common/guards/firebase-auth.guard.ts` — NEW
- `backend/api/src/common/guards/customer.guard.ts` — NEW
- `backend/api/src/common/guards/merchant.guard.ts` — NEW
- `backend/api/src/common/guards/driver.guard.ts` — NEW
- `backend/api/src/common/guards/admin.guard.ts` — NEW
- `backend/api/src/common/guards/index.ts` — NEW
- `backend/api/src/common/decorators/current-user.decorator.ts` — NEW
- `backend/api/src/common/decorators/index.ts` — NEW
- `backend/api/src/demo-guard.controller.ts` — NEW
- `backend/api/src/common/filters/http-exception.filter.ts` — MODIFIED (extract message from response object)
- `backend/api/src/app.module.ts` — MODIFIED (import FirebaseModule)
- `backend/api/.env.example` — MODIFIED (Firebase env vars added)
- `backend/api/package.json` — MODIFIED (firebase-admin ^12.0.0 added)
- `backend/api/src/common/guards/__tests__/firebase-auth.guard.spec.ts` — NEW
- `backend/api/src/common/guards/__tests__/role-guards.spec.ts` — NEW
- `backend/api/src/common/decorators/__tests__/current-user.decorator.spec.ts` — NEW
