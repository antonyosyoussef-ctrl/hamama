# Story 15-2: PII AES-256 Encryption at Rest

Status: ready-for-dev

## Story

As a platform operator,
I want all personally identifiable information (name, phone number, delivery addresses, National ID image URLs) to be encrypted at the application layer using AES-256,
So that even if the database files or backups are compromised, PII remains unreadable without the application encryption key — complying with NFR-02.2 and Egypt's Data Protection Law 151/2020.

## Acceptance Criteria

1. **[Encrypted fields at rest]** Given a new user registers or updates their profile, when the record is written to the database, then `users.displayName`, `users.phoneNumber`, `users.nationalIdImageUrl`, `users.selfieImageUrl`, and `addresses.rawAddress` are stored as AES-256-GCM ciphertext; the plaintext never appears in database rows, logs, or error messages.

2. **[Transparent read/decrypt]** Given any service reads a PII field from the database, then the `EncryptionService` automatically decrypts the value before it reaches the application layer — callers receive plaintext; no manual decrypt call is required at the controller or route level.

3. **[Key rotation support]** Given the `APP_ENCRYPTION_KEY` environment variable is rotated, when the `pnpm encryption:rotate` script runs, then all encrypted rows are re-encrypted with the new key in batches of 100 (with progress logging) and the old key is retired; no downtime is required.

4. **[No PII in logs or Sentry]** Given any application log or Sentry event fires, then no plaintext PII fields appear in the payload — all PII is either omitted or replaced with `[REDACTED]` before logging.

5. **[Search / lookup compatibility]** Given phone-number-based user lookup is required for OTP login, then the system maintains a separate `phoneHash` column (HMAC-SHA256 of normalised phone) used for equality lookup — the encrypted `phoneNumber` is for display only.

6. **[Data deletion compliance]** Given a user requests account deletion (existing Story 2-6 endpoint), then all encrypted PII columns for that user are overwritten with a tombstone marker `[DELETED]` within 72 hours, satisfying Law 151/2020 erasure obligation.

7. **[Backward compatibility migration]** Given existing plaintext rows in the database, when `pnpm encryption:migrate-existing` runs, then all existing plaintext PII is encrypted in-place; the migration is idempotent (already-encrypted rows are skipped via a `piiEncrypted` boolean column).

## Tasks / Subtasks

- [ ] Task 1 — EncryptionService
  - [ ] Create `backend/api/src/common/services/encryption.service.ts`
  - [ ] Use Node.js built-in `crypto` module: AES-256-GCM with random 12-byte IV per encryption
  - [ ] `encrypt(plaintext: string): string` — returns `iv:authTag:ciphertext` as base64-encoded colon-delimited string
  - [ ] `decrypt(ciphertext: string): string` — parses iv + authTag + ciphertext, throws `DecryptionError` on auth tag mismatch
  - [ ] `hmac(value: string): string` — HMAC-SHA256 for `phoneHash` lookup
  - [ ] Key source: `APP_ENCRYPTION_KEY` env var (32-byte hex string); throw on startup if missing or wrong length
  - [ ] Add `APP_ENCRYPTION_KEY` to `.env.example` and `deploy/docker-compose.yml` (placeholder value)
  - [ ] Register as global provider in `AppModule`

- [ ] Task 2 — Prisma schema updates
  - [ ] Add `piiEncrypted Boolean @default(false)` to `User` model
  - [ ] Add `phoneHash String? @unique` to `User` model (for lookup by phone)
  - [ ] Rename `phoneNumber` column to keep existing; mark as encrypted ciphertext (column stays `phoneNumber` — encrypted value stored)
  - [ ] Run `pnpm prisma migrate dev --name add-pii-encryption-fields`

- [ ] Task 3 — Prisma middleware for transparent encrypt/decrypt
  - [ ] Create `backend/api/src/common/prisma/pii-encryption.middleware.ts`
  - [ ] Prisma `$use` middleware: on `create` / `update` — encrypt target fields; on `findUnique` / `findFirst` / `findMany` — decrypt target fields in result
  - [ ] Encrypted fields list: `User.displayName`, `User.phoneNumber`, `User.nationalIdImageUrl`, `User.selfieImageUrl`, `Address.rawAddress`
  - [ ] Register middleware in `PrismaService` constructor

- [ ] Task 4 — Phone lookup migration
  - [ ] Update `UsersService.findByPhone(phone)` to use `where: { phoneHash: encryptionService.hmac(normalise(phone)) }` instead of `where: { phoneNumber: phone }`
  - [ ] Update all other phone-lookup call sites (OTP login, driver verification, etc.)
  - [ ] Ensure `normalise(phone)` strips whitespace and standardises `+20` prefix consistently

- [ ] Task 5 — Logging / Sentry redaction
  - [ ] Create `backend/api/src/common/utils/redact-pii.ts` — strips known PII keys from any object (deep traversal, key-based: `phoneNumber`, `displayName`, `rawAddress`, `nationalIdImageUrl`, `selfieImageUrl`)
  - [ ] Apply `redactPii()` in `SentryService.beforeSend` (if wrapping Sentry SDK)
  - [ ] Apply `redactPii()` in NestJS `LoggingInterceptor` for request/response bodies

- [ ] Task 6 — Migration script for existing data
  - [ ] Create `scripts/encrypt-existing-pii.ts` — iterates all `User` rows where `piiEncrypted = false`, encrypts fields in batches of 100, sets `piiEncrypted = true`, sets `phoneHash`
  - [ ] Create `scripts/rotate-encryption-key.ts` — reads old key from `APP_ENCRYPTION_KEY_OLD`, decrypts all rows, re-encrypts with `APP_ENCRYPTION_KEY`, clears `APP_ENCRYPTION_KEY_OLD`
  - [ ] Add npm scripts: `"encryption:migrate-existing"` and `"encryption:rotate"` to `backend/api/package.json`

- [ ] Task 7 — Tests
  - [ ] `encryption.service.spec.ts` — encrypt/decrypt roundtrip; different IV each time; GCM auth tag mismatch throws; hmac deterministic
  - [ ] `pii-encryption.middleware.spec.ts` — create stores encrypted; find returns decrypted; middleware skips non-PII models
  - [ ] `users.service.spec.ts` — `findByPhone` uses `phoneHash` lookup
  - [ ] `encrypt-existing-pii.spec.ts` — idempotent on already-encrypted rows; sets `piiEncrypted = true`

## Dev Notes

### Architecture Guardrails
- **AES-256-GCM** is the correct choice: it provides both confidentiality and integrity (auth tag). Do NOT use AES-256-CBC (no integrity check).
- **Key length**: `APP_ENCRYPTION_KEY` must be exactly 32 bytes (64 hex chars). Validate at startup.
- **IV uniqueness**: Generate a fresh 12-byte random IV for every `encrypt()` call. Store it alongside the ciphertext. Never reuse an IV with the same key.
- **Performance**: Middleware-level decrypt on every DB read adds ~0.1ms per field — negligible for current scale. For Phase 2 at 10k concurrent orders, consider moving to column-level DB encryption (pgcrypto) or a KMS.
- **Search limitation**: AES-256-GCM ciphertext is not searchable. The `phoneHash` (HMAC) approach handles the only equality-search use case. If fuzzy name search is needed in future, consider a dedicated search index over anonymised tokens.
- **Prisma middleware order**: Encryption middleware should run BEFORE any other middleware that reads PII fields.
- **`decrypt` on null/undefined**: Middleware must handle nullable columns gracefully — if a field is null, skip decrypt.
- **National ID image URLs**: These are object storage URLs, not the image bytes. Encrypting the URL at rest + requiring signed URL access (Story 15-3) provides defence-in-depth.

### NFR Reference
- NFR-02.2: "All PII (name, phone, address, National ID scans) must be encrypted at rest using AES-256."
- NFR-02.7: Egypt Data Protection Law 151/2020 — user data deletion within 72 hours of request.

### Existing Codebase Context
- PrismaService: `backend/api/src/prisma/prisma.service.ts`
- UsersService: `backend/api/src/modules/users/users.service.ts`
- Data deletion endpoint: `backend/api/src/modules/users/` (Story 2-6)
- Sentry setup: `backend/api/src/common/` (Story 1-5)

## Dev Agent Record

### Agent Model Used
_to be filled_

### Debug Log References
_to be filled_
