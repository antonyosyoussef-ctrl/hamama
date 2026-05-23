# Story 15-3: National ID Images — Private Bucket & Signed URLs

Status: ready-for-dev

## Story

As a platform operator,
I want National ID photos and driver selfies stored in a private, access-controlled object storage bucket with time-limited signed URLs,
So that these sensitive images are never directly publicly accessible — complying with NFR-02.3 and minimising PII exposure risk.

## Acceptance Criteria

1. **[No public bucket access]** Given the object storage bucket holding National ID images and driver selfies, when any attempt is made to access an image via its direct object URL (without a signature), then the server returns `403 Forbidden` — no image is served publicly.

2. **[Signed URL generation for admin]** Given an admin views a driver's identity verification record, when they tap "عرض الهوية", then the client calls `GET /api/v1/admin/drivers/:id/id-document-url` which returns a signed URL valid for 15 minutes; the admin's browser opens the image via the signed URL.

3. **[Signed URL generation for review flow]** Given a field agent submits a new driver registration with ID photo and selfie, when the upload completes, then the system stores the object key only (not the full public URL) in the database; the existing `nationalIdImageUrl` and `selfieImageUrl` columns are repurposed to store object storage keys (e.g., `drivers/abc123/national-id.jpg`).

4. **[Upload via presigned PUT]** Given the driver app needs to upload a National ID photo, when it calls `POST /api/v1/driver/id-upload/presign`, then the server returns a short-lived presigned PUT URL (5-minute expiry) pointing to the private bucket; the app uploads directly to storage without routing the image bytes through the API server.

5. **[URL expiry and refresh]** Given an admin opens a signed image URL, when 15 minutes pass after URL generation, then the URL expires and returns 403; the admin UI auto-refreshes via the API endpoint if the page is still open.

6. **[Audit log on image access]** Given any signed URL is generated for National ID or selfie, then a `SignedUrlAuditLog` record is created: `{ adminUserId, driverId, documentType, generatedAt, expiresAt }`.

7. **[No image URLs in API responses]** Given any driver-listing or order-assignment API response, then `nationalIdImageUrl` and `selfieImageUrl` are never included — only non-sensitive fields (name, rating, tier) are exposed.

## Tasks / Subtasks

- [ ] Task 1 — Object storage setup (S3-compatible)
  - [ ] Add `StorageService` at `backend/api/src/common/services/storage.service.ts` using AWS SDK v3 (`@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`)
  - [ ] `generatePresignedPutUrl(key: string, expiresInSeconds: number): Promise<string>` — for driver uploads
  - [ ] `generateSignedGetUrl(key: string, expiresInSeconds: number): Promise<string>` — for admin viewing
  - [ ] Add env vars: `S3_BUCKET_NAME`, `S3_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_ENDPOINT` (for MinIO compat on VPS) to `.env.example` and `deploy/docker-compose.yml`
  - [ ] Add MinIO service to `deploy/docker-compose.yml` as local dev S3 substitute with private-bucket policy

- [ ] Task 2 — Bucket policy enforcement
  - [ ] Add `scripts/setup-storage-bucket.ts` — creates the bucket if missing and applies a deny-all-public-read bucket policy
  - [ ] Add npm script `"storage:setup"` to `backend/api/package.json`
  - [ ] Document in `deploy/README.md`: bucket setup step must run before first production deployment

- [ ] Task 3 — DB schema: store object keys not URLs
  - [ ] Rename `User.nationalIdImageUrl` → `User.nationalIdObjectKey` (stores path like `drivers/{userId}/national-id.jpg`)
  - [ ] Rename `User.selfieImageUrl` → `User.selfieObjectKey`
  - [ ] Run `pnpm prisma migrate dev --name rename-id-image-url-to-object-key`
  - [ ] Update all existing references in codebase from `nationalIdImageUrl` to `nationalIdObjectKey`

- [ ] Task 4 — Prisma model: SignedUrlAuditLog
  - [ ] Add `SignedUrlAuditLog` model: `{ id (uuid PK), adminUserId (FK), driverId (FK), documentType (String), generatedAt (DateTime @default(now())), expiresAt (DateTime) }`
  - [ ] Include in migration above

- [ ] Task 5 — Driver identity upload presign endpoint
  - [ ] Add `POST /api/v1/driver/id-upload/presign` (DriverGuard) in `DriverIdentityController`
  - [ ] Body: `{ documentType: 'national_id' | 'selfie' }`
  - [ ] Returns: `{ presignedUrl: string, objectKey: string, expiresAt: string }`
  - [ ] After driver app confirms upload, driver calls `POST /api/v1/driver/id-upload/confirm` with `{ objectKey }` → sets `nationalIdObjectKey` on User record

- [ ] Task 6 — Admin signed URL endpoint
  - [ ] Add `GET /api/v1/admin/drivers/:id/id-document-url` (AdminGuard)
  - [ ] Query param: `?type=national_id|selfie`
  - [ ] Returns: `{ signedUrl: string, expiresAt: string }` (15-minute expiry)
  - [ ] Creates `SignedUrlAuditLog` record
  - [ ] Add "عرض الهوية" button to admin driver detail page (`apps/admin/app/drivers/[id]/page.tsx`) that fetches and opens the signed URL

- [ ] Task 7 — Strip image URLs from non-admin responses
  - [ ] Audit all `DriverGuard` and public endpoints: ensure `nationalIdObjectKey` and `selfieObjectKey` are excluded from response DTOs
  - [ ] Update `DriverDto` / response serializers: omit both fields with `@Exclude()` or manual omit

- [ ] Task 8 — Driver app: upload flow update
  - [ ] Update `apps/driver` (or equivalent screen from Story 2-3) to use presigned PUT instead of `multipart/form-data` POST to API
  - [ ] Call `POST /driver/id-upload/presign` → upload image binary to presigned URL → call `POST /driver/id-upload/confirm`

- [ ] Task 9 — Tests
  - [ ] `storage.service.spec.ts` — mock S3 client; presigned PUT URL generated with correct expiry; signed GET URL generated; bucket name from env
  - [ ] `driver-identity.controller.spec.ts` — `presign` returns url + objectKey; `confirm` sets objectKey on user
  - [ ] `admin-drivers.controller.spec.ts` — `id-document-url` returns signed URL; creates audit log; non-admin returns 403
  - [ ] `signed-url-audit.spec.ts` — audit log created on each signed URL request

## Dev Notes

### Architecture Guardrails
- **MinIO on VPS**: For the self-hosted VPS deployment (from Story 1-4), use MinIO as an S3-compatible object store. It supports presigned URLs identically to AWS S3. Add a MinIO container to `deploy/docker-compose.yml`.
- **Presigned PUT vs POST upload**: Use presigned PUT (single-file, simpler). AWS SDK v3 `PutObjectCommand` + `getSignedUrl` from `@aws-sdk/s3-request-presigner`.
- **Content-Type lock**: Lock the presigned PUT URL to `image/jpeg` content-type to prevent content-type substitution attacks.
- **Key naming**: Use `drivers/{userId}/{documentType}-{timestamp}.jpg` — include timestamp to avoid cache collisions on re-upload.
- **15-minute signed GET expiry**: This is the standard for sensitive document viewing. Do NOT use 1-hour — excessive exposure window.
- **Migration note**: Story 2-3 (Driver Identity Verification) already stores image URLs. The migration in Task 3 renames the column. Any existing rows with full HTTP URLs will need a one-time data migration to extract the object key from the URL (or re-upload via field agents if stored externally).
- **If already using Firebase Storage**: If the current implementation stores images in Firebase Storage, Firebase supports signed URLs natively via `firebase-admin` SDK — `storage().bucket().file(path).getSignedUrl({ action: 'read', expires: ... })`. Use the same `StorageService` interface to abstract the backend.

### NFR Reference
- NFR-02.3: "National ID images and driver selfies must be stored in a private, access-controlled bucket with signed URLs only."

### Existing Codebase Context
- Driver identity verification: `backend/api/src/modules/` (Story 2-3)
- Admin driver management: `apps/admin/app/drivers/` (Story 9-3)
- Deploy config: `deploy/docker-compose.yml` (Story 1-4)

## Dev Agent Record

### Agent Model Used
_to be filled_

### Debug Log References
_to be filled_
