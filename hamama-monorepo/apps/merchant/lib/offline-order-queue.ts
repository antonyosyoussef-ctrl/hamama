/**
 * Offline Order Queue — Story 5.4: Offline Order Queue with Auto-Sync
 *
 * Durable local SQLite queue for merchant order actions.
 * Used when the device loses internet connectivity so orders/acceptance
 * actions are never lost due to poor mobile signal.
 *
 * Architecture decision: uses expo-sqlite (React Native/Expo-compatible).
 * sqflite referenced in the epics text is a Flutter-only package and is
 * NOT used here. expo-sqlite is the correct choice for this Expo project.
 */
import * as SQLite from 'expo-sqlite'

export type QueueAction = 'accept' | 'mark_ready'
export type QueueStatus = 'pending' | 'synced' | 'failed' | 'discarded'

export interface QueueEntry {
  id: number
  orderId: string
  action: QueueAction
  payloadJson: string
  queuedAt: number
  retryCount: number
  lastError: string | null
  status: QueueStatus
}

/** Two-hour expiry per NFR-03.2 */
export const QUEUE_EXPIRY_MS = 2 * 60 * 60 * 1000

const DB_NAME = 'hamama-offline-queue.db'

let _db: SQLite.SQLiteDatabase | null = null

function getDb(): SQLite.SQLiteDatabase {
  if (!_db) {
    _db = SQLite.openDatabaseSync(DB_NAME)
    _db.execSync(`
      CREATE TABLE IF NOT EXISTS order_queue (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        orderId     TEXT    NOT NULL,
        action      TEXT    NOT NULL,
        payloadJson TEXT    NOT NULL DEFAULT '{}',
        queuedAt    INTEGER NOT NULL,
        retryCount  INTEGER NOT NULL DEFAULT 0,
        lastError   TEXT,
        status      TEXT    NOT NULL DEFAULT 'pending'
      );
      CREATE INDEX IF NOT EXISTS idx_oq_status ON order_queue(status);
    `)
  }
  return _db
}

/** Initialize the queue DB at app startup. */
export function initQueue(): void {
  getDb()
}

/**
 * Enqueue a merchant action.
 * Silently no-ops if a pending entry for the same (orderId, action) already
 * exists, preventing duplicate queued actions.
 */
export function enqueueAction(
  orderId: string,
  action: QueueAction,
  payload: Record<string, unknown> = {},
): void {
  const db = getDb()
  const duplicate = db.getFirstSync<{ id: number }>(
    `SELECT id FROM order_queue WHERE orderId = ? AND action = ? AND status = 'pending'`,
    orderId,
    action,
  )
  if (duplicate) return

  db.runSync(
    `INSERT INTO order_queue (orderId, action, payloadJson, queuedAt, retryCount, status)
     VALUES (?, ?, ?, ?, 0, 'pending')`,
    orderId,
    action,
    JSON.stringify(payload),
    Date.now(),
  )
}

/** Return all pending entries, ordered oldest-first. */
export function listPending(): QueueEntry[] {
  return getDb().getAllSync<QueueEntry>(
    `SELECT * FROM order_queue WHERE status = 'pending' ORDER BY queuedAt ASC`,
  )
}

/** Count of pending (un-synced) entries. */
export function getPendingCount(): number {
  const row = getDb().getFirstSync<{ count: number }>(
    `SELECT COUNT(*) AS count FROM order_queue WHERE status = 'pending'`,
  )
  return row?.count ?? 0
}

/** Set of orderIds that have a pending queue entry (used for UI dedup). */
export function getPendingOrderIds(): Set<string> {
  const rows = getDb().getAllSync<{ orderId: string }>(
    `SELECT orderId FROM order_queue WHERE status = 'pending'`,
  )
  return new Set(rows.map((r) => r.orderId))
}

/** Mark a queue entry as successfully synced. */
export function markSynced(id: number): void {
  getDb().runSync(
    `UPDATE order_queue SET status = 'synced' WHERE id = ?`,
    id,
  )
}

/** Increment retry count and record last error; move to 'failed'. */
export function markFailed(id: number, error: string): void {
  getDb().runSync(
    `UPDATE order_queue SET retryCount = retryCount + 1, lastError = ?, status = 'failed' WHERE id = ?`,
    error,
    id,
  )
}

/**
 * Discard all pending entries older than QUEUE_EXPIRY_MS (2 hours).
 * Returns the discarded entries so callers can log them to Sentry.
 */
export function discardExpired(): QueueEntry[] {
  const db = getDb()
  const cutoff = Date.now() - QUEUE_EXPIRY_MS
  const expired = db.getAllSync<QueueEntry>(
    `SELECT * FROM order_queue WHERE status = 'pending' AND queuedAt < ?`,
    cutoff,
  )
  if (expired.length > 0) {
    db.runSync(
      `UPDATE order_queue SET status = 'discarded' WHERE status = 'pending' AND queuedAt < ?`,
      cutoff,
    )
  }
  return expired
}

/**
 * Exposed for tests only — resets the module-level DB singleton so
 * the next call to getDb() opens a fresh mock database.
 * @internal
 */
export function _resetDbForTests(): void {
  _db = null
}
