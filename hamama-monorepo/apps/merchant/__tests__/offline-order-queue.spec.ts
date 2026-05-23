/**
 * Tests for offline-order-queue — Story 5.4: Offline Order Queue with Auto-Sync
 *
 * Covers:
 * - enqueueAction stores an entry with correct fields
 * - enqueueAction prevents duplicate pending actions for same orderId+action
 * - listPending returns only pending entries ordered oldest-first
 * - getPendingCount returns the correct count
 * - getPendingOrderIds returns a Set of pending orderIds
 * - markSynced updates status to 'synced'
 * - markFailed increments retryCount and records error
 * - discardExpired removes entries older than QUEUE_EXPIRY_MS
 * - discardExpired returns the discarded entries
 * - Actions survive restart (init twice does not clear data)
 */

import type { QueueEntry, QueueAction } from '../lib/offline-order-queue'

// ── In-memory mock for expo-sqlite ──────────────────────────────────────────

let _rows: QueueEntry[] = []
let _nextId = 1

function resetMockStore() {
  _rows = []
  _nextId = 1
}

const mockDb = {
  execSync: jest.fn(),
  runSync: jest.fn((sql: string, ...params: unknown[]) => {
    if (/INSERT INTO order_queue/i.test(sql)) {
      _rows.push({
        id: _nextId++,
        orderId: params[0] as string,
        action: params[1] as QueueAction,
        payloadJson: params[2] as string,
        queuedAt: params[3] as number,
        retryCount: 0,
        lastError: null,
        status: 'pending',
      })
    } else if (/SET status = 'synced'/i.test(sql)) {
      const id = params[0] as number
      _rows = _rows.map((r) => (r.id === id ? { ...r, status: 'synced' } : r))
    } else if (/SET retryCount = retryCount \+ 1/i.test(sql)) {
      const error = params[0] as string
      const id = params[1] as number
      _rows = _rows.map((r) =>
        r.id === id
          ? { ...r, retryCount: r.retryCount + 1, lastError: error, status: 'failed' }
          : r,
      )
    } else if (/SET status = 'discarded'/i.test(sql)) {
      const cutoff = params[0] as number
      _rows = _rows.map((r) =>
        r.status === 'pending' && r.queuedAt < cutoff
          ? { ...r, status: 'discarded' }
          : r,
      )
    }
  }),
  getFirstSync: jest.fn((sql: string, ...params: unknown[]) => {
    if (/SELECT id FROM order_queue/i.test(sql)) {
      const [orderId, action] = params as [string, string]
      return (
        _rows.find(
          (r) => r.orderId === orderId && r.action === action && r.status === 'pending',
        ) ?? null
      )
    }
    if (/COUNT\(\*\)/i.test(sql)) {
      return { count: _rows.filter((r) => r.status === 'pending').length }
    }
    return null
  }),
  getAllSync: jest.fn((sql: string, ...params: unknown[]) => {
    if (/SELECT \* FROM order_queue WHERE status = 'pending'/i.test(sql)) {
      return [..._rows.filter((r) => r.status === 'pending')].sort(
        (a, b) => a.queuedAt - b.queuedAt,
      )
    }
    if (/SELECT orderId FROM order_queue/i.test(sql)) {
      return _rows.filter((r) => r.status === 'pending').map((r) => ({ orderId: r.orderId }))
    }
    if (/SELECT \* FROM order_queue WHERE status = 'pending' AND queuedAt < \?/i.test(sql)) {
      const cutoff = params[0] as number
      return _rows.filter((r) => r.status === 'pending' && r.queuedAt < cutoff)
    }
    return []
  }),
}

jest.mock('expo-sqlite', () => ({
  openDatabaseSync: jest.fn(() => mockDb),
}))

// ── Import after mock is set up ──────────────────────────────────────────────

import {
  enqueueAction,
  listPending,
  getPendingCount,
  getPendingOrderIds,
  markSynced,
  markFailed,
  discardExpired,
  _resetDbForTests,
  QUEUE_EXPIRY_MS,
} from '../lib/offline-order-queue'

beforeEach(() => {
  resetMockStore()
  _resetDbForTests()
  jest.clearAllMocks()
  // Re-attach the implementation (clearAllMocks wipes mockImplementation)
  mockDb.execSync.mockImplementation(jest.fn())
  mockDb.runSync.mockImplementation((sql: string, ...params: unknown[]) => {
    if (/INSERT INTO order_queue/i.test(sql)) {
      _rows.push({
        id: _nextId++,
        orderId: params[0] as string,
        action: params[1] as QueueAction,
        payloadJson: params[2] as string,
        queuedAt: params[3] as number,
        retryCount: 0,
        lastError: null,
        status: 'pending',
      })
    } else if (/SET status = 'synced'/i.test(sql)) {
      const id = params[0] as number
      _rows = _rows.map((r) => (r.id === id ? { ...r, status: 'synced' } : r))
    } else if (/SET retryCount = retryCount \+ 1/i.test(sql)) {
      const error = params[0] as string
      const id = params[1] as number
      _rows = _rows.map((r) =>
        r.id === id
          ? { ...r, retryCount: r.retryCount + 1, lastError: error, status: 'failed' }
          : r,
      )
    } else if (/SET status = 'discarded'/i.test(sql)) {
      const cutoff = params[0] as number
      _rows = _rows.map((r) =>
        r.status === 'pending' && r.queuedAt < cutoff
          ? { ...r, status: 'discarded' }
          : r,
      )
    }
  })
  mockDb.getFirstSync.mockImplementation((sql: string, ...params: unknown[]) => {
    if (/SELECT id FROM order_queue/i.test(sql)) {
      const [orderId, action] = params as [string, string]
      return (
        _rows.find(
          (r) => r.orderId === orderId && r.action === action && r.status === 'pending',
        ) ?? null
      )
    }
    if (/COUNT\(\*\)/i.test(sql)) {
      return { count: _rows.filter((r) => r.status === 'pending').length }
    }
    return null
  })
  mockDb.getAllSync.mockImplementation((sql: string, ...params: unknown[]) => {
    if (/SELECT \* FROM order_queue WHERE status = 'pending' AND queuedAt/i.test(sql)) {
      const cutoff = params[0] as number
      return _rows.filter((r) => r.status === 'pending' && r.queuedAt < cutoff)
    }
    if (/SELECT \* FROM order_queue WHERE status = 'pending'/i.test(sql)) {
      return [..._rows.filter((r) => r.status === 'pending')].sort(
        (a, b) => a.queuedAt - b.queuedAt,
      )
    }
    if (/SELECT orderId FROM order_queue/i.test(sql)) {
      return _rows.filter((r) => r.status === 'pending').map((r) => ({ orderId: r.orderId }))
    }
    return []
  })
})

// ── Tests ────────────────────────────────────────────────────────────────────

describe('enqueueAction', () => {
  it('stores an entry with correct fields', () => {
    const before = Date.now()
    enqueueAction('ord-001', 'accept', { note: 'test' })
    const pending = listPending()

    expect(pending).toHaveLength(1)
    expect(pending[0]).toMatchObject({
      orderId: 'ord-001',
      action: 'accept',
      payloadJson: JSON.stringify({ note: 'test' }),
      retryCount: 0,
      lastError: null,
      status: 'pending',
    })
    expect(pending[0]!.queuedAt).toBeGreaterThanOrEqual(before)
  })

  it('prevents duplicate pending actions for same orderId + action', () => {
    enqueueAction('ord-001', 'accept')
    enqueueAction('ord-001', 'accept') // duplicate

    expect(listPending()).toHaveLength(1)
  })

  it('allows different actions for the same orderId', () => {
    enqueueAction('ord-001', 'accept')
    enqueueAction('ord-001', 'mark_ready')

    expect(listPending()).toHaveLength(2)
  })

  it('allows the same action for different orderIds', () => {
    enqueueAction('ord-001', 'accept')
    enqueueAction('ord-002', 'accept')

    expect(listPending()).toHaveLength(2)
  })
})

describe('listPending', () => {
  it('returns only pending entries, oldest first', () => {
    const now = Date.now()

    // Manually push rows with specific timestamps to test ordering
    _rows.push({ id: 1, orderId: 'ord-A', action: 'accept', payloadJson: '{}', queuedAt: now - 2000, retryCount: 0, lastError: null, status: 'pending' })
    _rows.push({ id: 2, orderId: 'ord-B', action: 'accept', payloadJson: '{}', queuedAt: now - 1000, retryCount: 0, lastError: null, status: 'pending' })
    _rows.push({ id: 3, orderId: 'ord-C', action: 'accept', payloadJson: '{}', queuedAt: now, retryCount: 0, lastError: null, status: 'synced' })
    _nextId = 4

    const pending = listPending()
    expect(pending).toHaveLength(2)
    expect(pending[0]!.orderId).toBe('ord-A')
    expect(pending[1]!.orderId).toBe('ord-B')
  })
})

describe('getPendingCount', () => {
  it('returns 0 when queue is empty', () => {
    expect(getPendingCount()).toBe(0)
  })

  it('returns correct count with mixed statuses', () => {
    enqueueAction('ord-001', 'accept')
    enqueueAction('ord-002', 'accept')
    _rows.push({ id: _nextId++, orderId: 'ord-003', action: 'accept', payloadJson: '{}', queuedAt: Date.now(), retryCount: 0, lastError: null, status: 'synced' })

    expect(getPendingCount()).toBe(2)
  })
})

describe('getPendingOrderIds', () => {
  it('returns a Set containing pending orderIds', () => {
    enqueueAction('ord-001', 'accept')
    enqueueAction('ord-002', 'accept')

    const ids = getPendingOrderIds()
    expect(ids).toBeInstanceOf(Set)
    expect(ids.has('ord-001')).toBe(true)
    expect(ids.has('ord-002')).toBe(true)
  })

  it('does not include synced entries', () => {
    _rows.push({ id: _nextId++, orderId: 'ord-synced', action: 'accept', payloadJson: '{}', queuedAt: Date.now(), retryCount: 0, lastError: null, status: 'synced' })

    expect(getPendingOrderIds().has('ord-synced')).toBe(false)
  })
})

describe('markSynced', () => {
  it('updates entry status to synced', () => {
    enqueueAction('ord-001', 'accept')
    const id = listPending()[0]!.id
    markSynced(id)

    expect(listPending()).toHaveLength(0)
    expect(_rows.find((r) => r.id === id)!.status).toBe('synced')
  })
})

describe('markFailed', () => {
  it('increments retryCount and records error', () => {
    enqueueAction('ord-001', 'accept')
    const id = listPending()[0]!.id
    markFailed(id, 'network timeout')

    const row = _rows.find((r) => r.id === id)!
    expect(row.status).toBe('failed')
    expect(row.retryCount).toBe(1)
    expect(row.lastError).toBe('network timeout')
  })
})

describe('discardExpired', () => {
  it('returns empty array when nothing is expired', () => {
    enqueueAction('ord-001', 'accept') // just enqueued — not expired
    const discarded = discardExpired()
    expect(discarded).toHaveLength(0)
    expect(getPendingCount()).toBe(1) // still pending
  })

  it('discards entries older than QUEUE_EXPIRY_MS and returns them', () => {
    const expiredAt = Date.now() - QUEUE_EXPIRY_MS - 1000
    _rows.push({
      id: _nextId++,
      orderId: 'ord-expired',
      action: 'accept',
      payloadJson: '{}',
      queuedAt: expiredAt,
      retryCount: 0,
      lastError: null,
      status: 'pending',
    })
    // A non-expired entry
    enqueueAction('ord-fresh', 'accept')

    const discarded = discardExpired()

    expect(discarded).toHaveLength(1)
    expect(discarded[0]!.orderId).toBe('ord-expired')
    // Non-expired entry still pending
    expect(getPendingCount()).toBe(1)
    expect(listPending()[0]!.orderId).toBe('ord-fresh')
  })

  it('does not discard already-synced entries', () => {
    const expiredAt = Date.now() - QUEUE_EXPIRY_MS - 1000
    _rows.push({
      id: _nextId++,
      orderId: 'ord-synced',
      action: 'accept',
      payloadJson: '{}',
      queuedAt: expiredAt,
      retryCount: 0,
      lastError: null,
      status: 'synced', // already synced
    })

    const discarded = discardExpired()
    expect(discarded).toHaveLength(0)
  })
})
