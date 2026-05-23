/**
 * Web stub for expo-sqlite — used only when running merchant on web.
 *
 * expo-sqlite requires native modules and isn't available in the browser.
 * For local web E2E we expose a minimal in-memory shim that satisfies the
 * surface used by `offline-order-queue.ts` (open, exec, runAsync, getAllAsync).
 *
 * Data stored here is per-tab and lost on reload — that's fine for testing.
 */

type Row = Record<string, unknown>

class WebDatabase {
  private tables = new Map<string, Row[]>()

  // No-op: schema creation handled by execAsync below
  // We just track logical tables seen via INSERT/SELECT.
  // The queue uses simple parameterized SQL; we recognize a few patterns.

  async execAsync(_sql: string): Promise<void> {
    // CREATE TABLE statements — just record table existence
    return
  }

  async runAsync(sql: string, params: unknown[] = []): Promise<{ lastInsertRowId: number; changes: number }> {
    const insertMatch = /^\s*INSERT\s+INTO\s+(\w+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/i.exec(sql)
    if (insertMatch) {
      const table = insertMatch[1]!
      const cols = insertMatch[2]!.split(',').map(c => c.trim())
      const row: Row = {}
      cols.forEach((c, i) => { row[c] = params[i] })
      const list = this.tables.get(table) ?? []
      const id = list.length + 1
      row['id'] = id
      list.push(row)
      this.tables.set(table, list)
      return { lastInsertRowId: id, changes: 1 }
    }

    const deleteMatch = /^\s*DELETE\s+FROM\s+(\w+)(?:\s+WHERE\s+(\w+)\s*=\s*\?)?/i.exec(sql)
    if (deleteMatch) {
      const table = deleteMatch[1]!
      const whereCol = deleteMatch[2]
      const list = this.tables.get(table) ?? []
      if (!whereCol) {
        this.tables.set(table, [])
        return { lastInsertRowId: 0, changes: list.length }
      }
      const value = params[0]
      const filtered = list.filter(r => r[whereCol] !== value)
      this.tables.set(table, filtered)
      return { lastInsertRowId: 0, changes: list.length - filtered.length }
    }

    return { lastInsertRowId: 0, changes: 0 }
  }

  async getAllAsync<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
    const m = /^\s*SELECT\s+.*?\s+FROM\s+(\w+)/i.exec(sql)
    if (!m) return []
    const table = m[1]!
    const list = this.tables.get(table) ?? []
    void params
    return list as unknown as T[]
  }

  async getFirstAsync<T = Row>(sql: string, params: unknown[] = []): Promise<T | null> {
    const rows = await this.getAllAsync<T>(sql, params)
    return rows[0] ?? null
  }

  async closeAsync(): Promise<void> { /* no-op */ }

  // Synchronous variants — same logic, but expo-sqlite v15 prefers sync for queue ops
  execSync(sql: string): void {
    void sql
  }

  runSync(sql: string, ...rest: unknown[]): { lastInsertRowId: number; changes: number } {
    const params = rest.length === 1 && Array.isArray(rest[0]) ? rest[0] as unknown[] : rest
    const insertMatch = /^\s*INSERT\s+INTO\s+(\w+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/i.exec(sql)
    if (insertMatch) {
      const table = insertMatch[1]!
      const cols = insertMatch[2]!.split(',').map(c => c.trim())
      const row: Row = {}
      cols.forEach((c, i) => { row[c] = params[i] })
      const list = this.tables.get(table) ?? []
      const id = list.length + 1
      if (row['id'] === undefined) row['id'] = id
      list.push(row)
      this.tables.set(table, list)
      return { lastInsertRowId: id, changes: 1 }
    }
    const deleteMatch = /^\s*DELETE\s+FROM\s+(\w+)(?:\s+WHERE\s+(\w+)\s*=\s*\?)?/i.exec(sql)
    if (deleteMatch) {
      const table = deleteMatch[1]!
      const whereCol = deleteMatch[2]
      const list = this.tables.get(table) ?? []
      if (!whereCol) {
        this.tables.set(table, [])
        return { lastInsertRowId: 0, changes: list.length }
      }
      const value = params[0]
      const filtered = list.filter(r => r[whereCol] !== value)
      this.tables.set(table, filtered)
      return { lastInsertRowId: 0, changes: list.length - filtered.length }
    }
    const updateMatch = /^\s*UPDATE\s+(\w+)\s+SET\s+/i.exec(sql)
    if (updateMatch) {
      // Best-effort: not parsing SET clauses for the shim
      return { lastInsertRowId: 0, changes: 0 }
    }
    return { lastInsertRowId: 0, changes: 0 }
  }

  getAllSync<T = Row>(sql: string, ...rest: unknown[]): T[] {
    const params = rest.length === 1 && Array.isArray(rest[0]) ? rest[0] as unknown[] : rest
    void params
    const m = /^\s*SELECT\s+.*?\s+FROM\s+(\w+)/i.exec(sql)
    if (!m) return []
    const table = m[1]!
    const list = this.tables.get(table) ?? []
    return list as unknown as T[]
  }

  getFirstSync<T = Row>(sql: string, ...rest: unknown[]): T | null {
    const rows = this.getAllSync<T>(sql, ...rest)
    return rows[0] ?? null
  }
}

const dbCache = new Map<string, WebDatabase>()

export async function openDatabaseAsync(name: string): Promise<WebDatabase> {
  let db = dbCache.get(name)
  if (!db) {
    db = new WebDatabase()
    dbCache.set(name, db)
  }
  return db
}

export function openDatabaseSync(name: string): WebDatabase {
  let db = dbCache.get(name)
  if (!db) {
    db = new WebDatabase()
    dbCache.set(name, db)
  }
  return db
}

export type SQLiteDatabase = WebDatabase

const defaultExport = { openDatabaseAsync, openDatabaseSync }
export default defaultExport
