/**
 * Admin Export Types — Story 9.4: Platform Data CSV Export
 *
 * Shared between:
 *   - backend/api  (export service + controller)
 *   - apps/admin   (export UI page)
 */

// ─── Export Type ───────────────────────────────────────────────────────────────

/** The three supported export data categories. */
export type AdminExportType = 'orders' | 'users' | 'earnings'

// ─── Request ───────────────────────────────────────────────────────────────────

/**
 * Query parameters for GET /api/v1/admin/export/:type
 * AC1 — type, date range, optional neighborhood filter.
 */
export interface AdminExportRequest {
  dateFrom: string         // ISO 8601 date string  e.g. "2026-01-01"
  dateTo: string           // ISO 8601 date string  e.g. "2026-04-01"
  neighborhoodId?: string  // Optional UUID — omit to export all neighborhoods
}

// ─── Async Job Status ──────────────────────────────────────────────────────────

/** Lifecycle states for an async BullMQ export job. */
export type AdminExportJobStatus = 'pending' | 'processing' | 'ready' | 'failed'

// ─── Responses ────────────────────────────────────────────────────────────────

/**
 * Returned when the date range ≤ 90 days — CSV is streamed synchronously.
 * AC1, AC2, AC3.
 */
export interface AdminExportSyncResponse {
  async: false
  /** Raw CSV string (UTF-8 with BOM) — client triggers browser download. */
  csv: string
  filename: string
}

/**
 * Returned when the date range > 90 days — job queued asynchronously.
 * AC4.
 */
export interface AdminExportAsyncResponse {
  async: true
  jobId: string
  /** Arabic informational message shown to admin. */
  message: string
}

/** Union of sync and async export responses. */
export type AdminExportResponse = AdminExportSyncResponse | AdminExportAsyncResponse
