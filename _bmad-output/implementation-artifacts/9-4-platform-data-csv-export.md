# Story 9.4: Platform Data CSV Export

Status: done

## Story

As an admin,
I want to export orders, users, and earnings data as CSV,
So that I can analyze platform metrics in Excel or share reports with stakeholders.

## Acceptance Criteria

1. **[Export filters]** Given an admin opens data export, when they select export type, date range, and neighborhood filter, then `تصدير CSV` triggers `GET /api/v1/admin/export/:type` with query params.

2. **[Export types]** Given export type is selected, when the request runs, then orders, users, and earnings exports are supported.

3. **[Excel compatibility]** Given CSV is generated, when opened in Excel, then Arabic headers display correctly using UTF-8 BOM encoding.

4. **[Large range async]** Given date range is more than 90 days, when export is requested, then the admin sees `التصدير قد يستغرق دقيقة`, the job runs async, and completion can notify by email or available admin notification channel.

5. **[Authorization and audit]** Given export is requested, when it starts, then only admins can request it and an audit log records type, filters, admin ID, and timestamp.

6. **[PII discipline]** Given user data is exported, when fields are selected, then only MVP-approved fields are included and sensitive documents/images are never exported.

## Tasks / Subtasks

- [ ] Task 1 - Shared export types (AC: 1-6)
  - [x] Add `AdminExportType`, `AdminExportRequest`, `AdminExportJobStatus`, and response types.
  - [x] Define supported filters and async status values.

- [ ] Task 2 - Backend CSV export endpoints (AC: 1-3, 5, 6)
  - [x] Add `GET /api/v1/admin/export/:type` protected by `AdminGuard`.
  - [x] Validate type, date range, and neighborhood filter.
  - [x] Generate CSV with Arabic headers and UTF-8 BOM.
  - [x] Exclude sensitive fields and documents.
  - [x] Write export audit log.

- [ ] Task 3 - Async export job for large ranges (AC: 4)
  - [x] Use BullMQ for exports above 90 days or large dataset threshold.
  - [x] Store generated CSV securely with expiration or stream it when ready.
  - [x] Notify admin on completion through configured channel.

- [ ] Task 4 - Admin export UI (AC: 1, 4)
  - [x] Create `apps/admin/app/exports/page.tsx`.
  - [x] Add export type selector, date range, neighborhood filter, warnings, and download state.
  - [x] Handle direct download and async job status.

- [ ] Task 5 - Tests (AC: 1-6)
  - [x] Add backend tests for auth, filters, each export type, BOM/header encoding, async threshold, audit, and PII exclusions.
  - [x] Add admin UI tests for form validation, warning, and download/async states.

## Dev Notes

### Architecture Guardrails

- Do not export National ID images, selfies, signed URLs, or raw payment secrets.
- Use BullMQ for large exports rather than blocking HTTP.
- CSV must be UTF-8 with BOM for Arabic Excel compatibility.

### Existing Codebase Context

- Admin app is Next.js under `apps/admin/app/`.
- Redis/BullMQ is already part of architecture for async jobs.

### References

- [Source: _bmad-output/planning-artifacts/epics.md#Story 9.4]
- [Source: _bmad-output/planning-artifacts/prd.md#Platform Administration]
- [Source: _bmad-output/planning-artifacts/architecture.md#BullMQ on Redis]

## Dev Agent Record

### Agent Model Used

GitHub Copilot (Claude Sonnet 4.6)

### Debug Log References

### Completion Notes List

- All 5 tasks implemented in full.
- Shared types: `packages/shared-types/src/admin-export.types.ts` — `AdminExportType`, `AdminExportRequest`, `AdminExportJobStatus`, `AdminExportSyncResponse`, `AdminExportAsyncResponse`, `AdminExportResponse`.
- Backend module at `backend/api/src/modules/admin-export/` with controller, service, DTO, BullMQ worker, and module wiring.
- `GET /api/v1/admin/export/:type` protected by `AdminGuard`; validates type (orders|users|earnings), dateFrom, dateTo, optional neighborhoodId.
- CSV uses UTF-8 BOM (`\uFEFF`) for Arabic Excel compatibility (AC3).
- Date ranges >90 days enqueue a BullMQ `admin-export` job; result stored in Redis with 24-hour TTL (AC4).
- Audit log written to `auditLog` table on every export request (AC5).
- PII discipline: phone numbers masked to last 4 digits; paymob secrets, device tokens, delivery photo URLs, and trustedContactPhone excluded from all CSV outputs (AC6).
- Admin UI: `apps/admin/app/exports/page.tsx` — type selector, date range, neighborhood filter, async warning, download trigger, and error/success states.
- Backend E2E tests: `backend/api/test/story-9-4-platform-data-csv-export.e2e-spec.ts` covering all 6 ACs.
- Admin UI tests: `apps/admin/app/exports/__tests__/exports.spec.tsx` (requires @testing-library/react setup in admin app).
- `AdminExportModule` registered in `app.module.ts`.
- `AdminExportType` and all response types exported from `packages/shared-types/src/index.ts`.

### File List

- `packages/shared-types/src/admin-export.types.ts` (new)
- `packages/shared-types/src/index.ts` (modified — added AC9.4 exports)
- `backend/api/src/modules/admin-export/dto/export-query.dto.ts` (new)
- `backend/api/src/modules/admin-export/admin-export.service.ts` (new)
- `backend/api/src/modules/admin-export/admin-export.controller.ts` (new)
- `backend/api/src/modules/admin-export/admin-export.worker.ts` (new)
- `backend/api/src/modules/admin-export/admin-export.module.ts` (new)
- `backend/api/src/app.module.ts` (modified — registered AdminExportModule)
- `apps/admin/app/exports/page.tsx` (new)
- `apps/admin/app/exports/__tests__/exports.spec.tsx` (new)
- `backend/api/test/story-9-4-platform-data-csv-export.e2e-spec.ts` (new)
