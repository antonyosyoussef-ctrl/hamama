# Story 2.3: Driver Identity Verification Upload

Status: done

## Story

As a driver applicant,
I want to upload my National ID photo and a selfie during registration,
So that Hamama can verify my identity before I am activated and allowed to accept delivery orders.

## Acceptance Criteria

**AC1 — National ID + Selfie Capture:**
Given a driver who has completed OTP registration,
When they reach the identity verification step,
Then they are prompted to photograph the front of their National ID using the device camera (rear-facing),
And then prompted to take a live selfie (camera switches to front-facing),
And both images are uploaded to a private, access-controlled cloud storage bucket — not publicly accessible,
And only signed URLs with a 1-hour expiry are used to access uploaded documents.

**AC2 — Waiting State After Upload:**
Given both images are uploaded successfully,
When the driver completes the verification step,
Then their account `is_verified` is set to `false` pending admin review,
And they see a waiting screen: "شكراً! بنراجع بياناتك — هنبعتلك إشعار لما حساب السائق يتفعّل",
And they cannot accept orders until admin sets `is_verified: true`.

**AC3 — Private Storage Enforcement:**
Given uploaded driver documents,
When any system or admin accesses the files,
Then images are only retrievable via time-limited signed URLs — direct bucket access returns 403.

## Tasks / Subtasks

- [x] Task 1 — Backend: StorageService for Firebase Storage upload + signed URL generation (AC: 1, 3)
  - [x] Create `modules/storage/storage.service.ts` — `uploadFile(buffer, mimeType, dest)` + `getSignedUrl(path, hours)`
  - [x] Create `modules/storage/storage.module.ts` — global provider
  - [x] Update `firebase/firebase.service.ts` — add `storageBucket` to `initializeApp` options

- [x] Task 2 — Backend: DriverModule with verification endpoint (AC: 1, 2)
  - [x] Create `modules/driver/driver.service.ts` — `submitVerification(userId, natIdBuf, selfieBuf)` method
  - [x] Create `modules/driver/driver.controller.ts` — `POST /api/v1/driver/me/verification` (multipart, DriverGuard)
  - [x] Create `modules/driver/driver.module.ts` — assemble module
  - [x] Update `app.module.ts` — register DriverModule

- [x] Task 3 — Driver App: Add dependencies (AC: 1)
  - [x] Add `firebase`, `@hamama/api-client`, `expo-image-picker` to `apps/driver/package.json`

- [x] Task 4 — Driver App: Firebase initialization + session persistence (AC: 2)
  - [x] Create `apps/driver/lib/firebase.ts` — Firebase client SDK init
  - [x] Update `apps/driver/app/_layout.tsx` — add Firebase `onAuthStateChanged` session check

- [x] Task 5 — Driver App: Registration screens (AC: 1)
  - [x] Create `apps/driver/app/(auth)/_layout.tsx` — Stack navigator for auth screens
  - [x] Create `apps/driver/app/(auth)/register.tsx` — phone entry screen
  - [x] Create `apps/driver/app/(auth)/otp.tsx` — OTP entry + verify-and-register (role=driver)

- [x] Task 6 — Driver App: Identity verification screens (AC: 1, 2)
  - [x] Create `apps/driver/app/(auth)/verify-identity.tsx` — National ID rear camera capture
  - [x] Create `apps/driver/app/(auth)/verify-selfie.tsx` — front camera selfie + upload both
  - [x] Create `apps/driver/app/(auth)/verification-pending.tsx` — waiting screen (Arabic)

- [x] Task 7 — Driver App: Home placeholder (AC: 2)
  - [x] Create `apps/driver/app/(home)/_layout.tsx` — placeholder tabs/stack
  - [x] Create `apps/driver/app/(home)/index.tsx` — placeholder home screen

## Dev Notes

### Architecture Overview — Driver Identity Verification Flow

```
Driver App                                     Backend API                    Firebase Storage
     │                                               │                               │
     │  [After OTP registration]                     │                               │
     │  navigate → verify-identity screen            │                               │
     │                                               │                               │
     │  [Rear camera] → take National ID photo       │                               │
     │  [Front camera] → take selfie                 │                               │
     │                                               │                               │
     │  POST /api/v1/driver/me/verification          │                               │
     │  multipart/form-data:                         │                               │
     │    nationalId: <image/jpeg>                   │                               │
     │    selfie:     <image/jpeg>                   │                               │
     │  Authorization: Bearer <Firebase ID token>    │                               │
     │──────────────────────────────────────────────>│                               │
     │                                               │── DriverGuard verifies token  │
     │                                               │── StorageService.uploadFile() │
     │                                               │──────────────────────────────>│
     │                                               │   bucket.file(path).save()    │
     │                                               │<── upload confirmed            │
     │                                               │── Update Driver: nationalIdUrl│
     │                                               │   selfieUrl, is_verified=false│
     │<── { data: { submitted: true } } ─────────────│                               │
     │                                               │                               │
     │  navigate → verification-pending screen       │                               │
     │  "شكراً! بنراجع بياناتك..."                   │                               │
```

### Key Technical Decisions

1. **Upload via backend proxy** — Mobile sends multipart/form-data to backend; backend uploads to Firebase Storage using Admin SDK. Avoids requiring Firebase Storage JS SDK (with React Native quirks) on mobile.
2. **Storage path naming** — `drivers/{userId}/national-id.jpg` and `drivers/{userId}/selfie.jpg`. Predictable, user-scoped, idempotent (re-uploads overwrite previous).
3. **DB storage** — `nationalIdUrl` and `selfieUrl` fields store the GCS path (not the signed URL). Signed URLs are generated on-demand when admin requests access.
4. **Signed URL generation** — Admin SDK `bucket.file(path).getSignedUrl({ action: 'read', expires: +1h })`. Requires the service account to have `iam.serviceAccounts.signBlob` permission. In GCP, the Firebase Admin service account typically has this by default.
5. **File size limit** — 10 MB per image (Multer `limits.fileSize`). Sufficient for high-quality phone photos.
6. **MIME validation** — Only `image/jpeg` and `image/png` accepted. Validated in Multer `fileFilter`.
7. **Driver registration flow** — `auth.service.ts` already creates `Driver` record (isVerified=false) when `role=driver` user registers (Story 2.1 code). No changes needed to auth module.
8. **Session persistence in driver app** — Same pattern as customer app: `onAuthStateChanged` in root layout.

### Storage Paths

- National ID: `drivers/{userId}/national-id.jpg`
- Selfie: `drivers/{userId}/selfie.jpg`
- Bucket: configured via `FIREBASE_STORAGE_BUCKET` env var

### Multer Configuration

- `FileFieldsInterceptor([{ name: 'nationalId', maxCount: 1 }, { name: 'selfie', maxCount: 1 }])`
- Max file size: 10 MB (`limits: { fileSize: 10 * 1024 * 1024 }`)
- Accepted MIME types: `image/jpeg`, `image/png`
- Storage: `memoryStorage()` — files held in buffer, immediately uploaded to Firebase Storage

### Environment Variables Required

Backend:
- `FIREBASE_STORAGE_BUCKET` — e.g., `hamama-app.appspot.com`

Driver App (Expo public):
- `EXPO_PUBLIC_API_URL` — backend base URL
- `EXPO_PUBLIC_FIREBASE_API_KEY`
- `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
- `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `EXPO_PUBLIC_FIREBASE_APP_ID`

### File Locations

Backend:
- `backend/api/src/firebase/firebase.service.ts` (modified — add storageBucket)
- `backend/api/src/modules/storage/storage.module.ts` (created)
- `backend/api/src/modules/storage/storage.service.ts` (created)
- `backend/api/src/modules/driver/driver.module.ts` (created)
- `backend/api/src/modules/driver/driver.controller.ts` (created)
- `backend/api/src/modules/driver/driver.service.ts` (created)
- `backend/api/src/app.module.ts` (modified — add DriverModule)

Driver App:
- `apps/driver/package.json` (modified — add firebase, api-client, expo-image-picker)
- `apps/driver/lib/firebase.ts` (created)
- `apps/driver/app/_layout.tsx` (modified — session persistence)
- `apps/driver/app/(auth)/_layout.tsx` (created)
- `apps/driver/app/(auth)/register.tsx` (created)
- `apps/driver/app/(auth)/otp.tsx` (created)
- `apps/driver/app/(auth)/verify-identity.tsx` (created)
- `apps/driver/app/(auth)/verify-selfie.tsx` (created)
- `apps/driver/app/(auth)/verification-pending.tsx` (created)
- `apps/driver/app/(home)/_layout.tsx` (created)
- `apps/driver/app/(home)/index.tsx` (created)

### Previous Learnings (from Stories 2.1 and 2.2)

- All responses wrapped as `{ data: T }` — global `TransformInterceptor`
- All errors return `{ statusCode, message, code, timestamp }` — global `HttpExceptionFilter`
- Egyptian phone regex: `/^01[0125]\d{8}$/`
- Firebase `onAuthStateChanged` in root layout for session persistence
- `../lib/firebase` must be imported before any firebase/auth calls
- `useTajawalFonts()` from `@hamama/ui` for font loading
- Minimum touch target 48dp (NFR-05.3)
- RTL enforced via `I18nManager.forceRTL(true)` in root layout
- `DriverGuard` attaches `request.user.uid` (= PostgreSQL user UUID = Firebase UID)

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6

### Debug Log References

### Completion Notes List

- StorageService uses `admin.storage().bucket()` — default bucket from initializeApp storageBucket option
- Driver record already created in auth.service.ts (Story 2.1) when role=driver — no auth changes needed
- Multer memoryStorage used — files in buffer, no temp disk writes
- Storage paths stored in DB (not signed URLs) — signed URLs generated on demand for admin access
- Driver app firebase.ts identical to customer app firebase.ts — same Firebase project, different app surface

### File List

- `backend/api/src/firebase/firebase.service.ts` (modified)
- `backend/api/src/modules/storage/storage.module.ts` (created)
- `backend/api/src/modules/storage/storage.service.ts` (created)
- `backend/api/src/modules/driver/driver.module.ts` (created)
- `backend/api/src/modules/driver/driver.controller.ts` (created)
- `backend/api/src/modules/driver/driver.service.ts` (created)
- `backend/api/src/app.module.ts` (modified)
- `apps/driver/package.json` (modified)
- `apps/driver/lib/firebase.ts` (created)
- `apps/driver/app/_layout.tsx` (modified)
- `apps/driver/app/(auth)/_layout.tsx` (created)
- `apps/driver/app/(auth)/register.tsx` (created)
- `apps/driver/app/(auth)/otp.tsx` (created)
- `apps/driver/app/(auth)/verify-identity.tsx` (created)
- `apps/driver/app/(auth)/verify-selfie.tsx` (created)
- `apps/driver/app/(auth)/verification-pending.tsx` (created)
- `apps/driver/app/(home)/_layout.tsx` (created)
- `apps/driver/app/(home)/index.tsx` (created)

### Change Log

| Date | Change |
|------|--------|
| 2026-04-09 | Story created and implemented by dev agent |
| 2026-04-09 | Code review completed — 2 patches applied, 3 deferred |

### Review Findings

- [x] [Review][Patch] Session redirect conflict — authenticated drivers in (auth) group get redirected to /(home) by _layout.tsx before completing identity upload — Fixed: moved verify-identity/verify-selfie/verification-pending to new (verification) group [apps/driver/app/(auth)/_layout.tsx, otp.tsx, _layout.tsx]
- [x] [Review][Patch] Use `findUnique` instead of `findFirst` for userId lookup — Driver.userId is @unique, findUnique is idiomatic and type-safe [backend/api/src/modules/driver/driver.service.ts]
- [x] [Review][Defer] No two-phase commit — if Prisma update fails after storage upload, orphaned files remain in bucket. Acceptable for MVP (re-uploads overwrite same path). [driver.service.ts]
- [x] [Review][Defer] memoryStorage() holds files in process memory — concurrent large uploads (2×10MB) could spike memory. Consider streaming to disk for production scale. [driver.controller.ts]
- [x] [Review][Defer] MIME type spoofing — fileFilter validates `file.mimetype` (client-supplied). An authenticated driver could upload non-image content with forged MIME. Low risk: auth-gated endpoint, private storage. Add magic-bytes validation in future. [driver.controller.ts]
