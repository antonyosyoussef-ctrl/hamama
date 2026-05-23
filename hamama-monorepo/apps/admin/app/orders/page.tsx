'use client'

/**
 * Orders Monitoring Page — Story 9.1: Real-Time Order Monitoring Dashboard
 *
 * Admin dashboard page displaying all active orders across neighborhoods.
 * Polls every 10 seconds. Highlights stuck-pending orders in red.
 * Detail panel shows full timeline on row click.
 * Manual intervention modal with required note — logged to audit trail.
 *
 * AC1: Table with orderId, neighborhood, merchant, driver, customer, elapsed, status.
 * AC2: Auto-refresh every 10 seconds.
 * AC3: Stuck-pending (>10 min) rows highlighted red with label.
 * AC4: Click row → detail panel with full timeline.
 * AC5: تدخل يدوي → modal → mark step complete with required note.
 * AC6: Protected by admin token (done at backend).
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  AdminOrderMonitoringRow,
  AdminOrderTimeline,
  ManualOrderInterventionRequest,
} from '@hamama/shared-types'

// ─── Config ───────────────────────────────────────────────────────────────────

const API_BASE =
  typeof window !== 'undefined'
    ? (process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:3000')
    : 'http://localhost:3000'

const POLL_INTERVAL_MS = 10_000

const STATUS_LABEL: Record<string, string> = {
  pending: 'في الانتظار',
  accepted: 'مقبول',
  picked_up: 'تم الاستلام',
}

const NEXT_STATUS_LABEL: Record<string, string> = {
  pending: 'accepted',
  accepted: 'picked_up',
  picked_up: 'delivered',
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds}ث`
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}د ${s}ث`
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

// ─── API calls ────────────────────────────────────────────────────────────────

async function fetchActiveOrders(token: string): Promise<AdminOrderMonitoringRow[]> {
  const res = await fetch(`${API_BASE}/api/v1/admin/orders/active`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })
  if (!res.ok) throw new Error('فشل تحميل الطلبات')
  const json = (await res.json()) as { data: AdminOrderMonitoringRow[] }
  return json.data
}

async function fetchTimeline(orderId: string, token: string): Promise<AdminOrderTimeline> {
  const res = await fetch(`${API_BASE}/api/v1/admin/orders/${orderId}/timeline`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })
  if (!res.ok) throw new Error('فشل تحميل التفاصيل')
  return (await res.json()) as AdminOrderTimeline
}

async function postIntervene(
  orderId: string,
  body: ManualOrderInterventionRequest,
  token: string,
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/admin/orders/${orderId}/intervene`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err = (await res.json()) as { message?: string }
    throw new Error(err.message ?? 'فشل التدخل اليدوي')
  }
}

// ─── Sub-components ──────────────────────────────────────────────────────────

interface TimelinePanelProps {
  timeline: AdminOrderTimeline
  onClose: () => void
}

function TimelinePanel({ timeline, onClose }: TimelinePanelProps) {
  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="تفاصيل الطلب"
    >
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg p-6" dir="rtl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">مسار الطلب</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
            aria-label="إغلاق"
          >
            ×
          </button>
        </div>
        <p className="text-xs text-gray-400 font-mono mb-4">{timeline.orderId}</p>

        <div className="space-y-3">
          <MilestoneRow label="تم الإنشاء" time={timeline.createdAt} />
          <MilestoneRow label="تم القبول" time={timeline.acceptedAt} />
          <MilestoneRow label="تم الاستلام من المحل" time={timeline.pickedUpAt} />
          <MilestoneRow label="تم التوصيل" time={timeline.deliveredAt} />
          <MilestoneRow label="ملغي" time={timeline.cancelledAt} />
        </div>

        {timeline.events.length > 0 && (
          <details className="mt-4">
            <summary className="text-xs text-gray-400 cursor-pointer">
              كل التغييرات ({timeline.events.length})
            </summary>
            <ul className="mt-2 space-y-1 text-xs text-gray-500">
              {timeline.events.map((ev, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-gray-300">{formatTimestamp(ev.changedAt)}</span>
                  <span>
                    {ev.fromStatus ?? '—'} → {ev.toStatus}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  )
}

function MilestoneRow({ label, time }: { label: string; time: string | null }) {
  return (
    <div className="flex justify-between items-center">
      <span className={`text-sm ${time ? 'text-gray-700 font-medium' : 'text-gray-300'}`}>
        {label}
      </span>
      <span className={`text-sm font-mono ${time ? 'text-gray-600' : 'text-gray-200'}`}>
        {formatTimestamp(time)}
      </span>
    </div>
  )
}

interface InterventionModalProps {
  row: AdminOrderMonitoringRow
  onClose: () => void
  onSuccess: () => void
  token: string
}

function InterventionModal({ row, onClose, onSuccess, token }: InterventionModalProps) {
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const nextStatus = NEXT_STATUS_LABEL[row.status] as ManualOrderInterventionRequest['newStatus']

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!note.trim()) {
      setError('الملاحظة مطلوبة')
      return
    }
    setLoading(true)
    setError(null)
    try {
      await postIntervene(row.orderId, { newStatus: nextStatus, note: note.trim() }, token)
      onSuccess()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="تدخل يدوي"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6"
        dir="rtl"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">تدخل يدوي</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
            aria-label="إغلاق"
          >
            ×
          </button>
        </div>

        <p className="text-sm text-gray-600 mb-4">
          تغيير حالة الطلب من{' '}
          <span className="font-semibold">{STATUS_LABEL[row.status] ?? row.status}</span> إلى{' '}
          <span className="font-semibold">{STATUS_LABEL[nextStatus] ?? nextStatus}</span>
        </p>

        <p className="text-xs text-gray-400 font-mono mb-4">{row.orderId}</p>

        <label className="block mb-1 text-sm font-medium text-gray-700">
          ملاحظة التدخل <span className="text-red-500">*</span>
        </label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="سبب التدخل اليدوي..."
          required
          rows={3}
          maxLength={1000}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />

        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="mt-4 w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white text-sm font-medium rounded-lg transition-colors"
        >
          {loading ? 'جاري التنفيذ...' : 'تأكيد التدخل'}
        </button>
      </form>
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function OrdersMonitoringPage() {
  const [orders, setOrders] = useState<AdminOrderMonitoringRow[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedRow, setSelectedRow] = useState<AdminOrderMonitoringRow | null>(null)
  const [timeline, setTimeline] = useState<AdminOrderTimeline | null>(null)
  const [timelineLoading, setTimelineLoading] = useState(false)
  const [interventionRow, setInterventionRow] = useState<AdminOrderMonitoringRow | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // In a real deployment the admin token comes from the Firebase session cookie / auth context.
  // For this MVP the admin panel uses an env-level service token (same pattern as server actions).
  const token = process.env.NEXT_PUBLIC_ADMIN_TOKEN ?? ''

  const loadOrders = useCallback(async () => {
    try {
      const data = await fetchActiveOrders(token)
      setOrders(data)
      setLoadError(null)
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'خطأ في التحميل')
    }
  }, [token])

  // Initial load + polling every 10 s
  useEffect(() => {
    void loadOrders()
    intervalRef.current = setInterval(() => void loadOrders(), POLL_INTERVAL_MS)
    return () => {
      if (intervalRef.current !== null) clearInterval(intervalRef.current)
    }
  }, [loadOrders])

  async function handleRowClick(row: AdminOrderMonitoringRow) {
    setSelectedRow(row)
    setTimeline(null)
    setTimelineLoading(true)
    try {
      const tl = await fetchTimeline(row.orderId, token)
      setTimeline(tl)
    } catch {
      setTimeline(null)
    } finally {
      setTimelineLoading(false)
    }
  }

  function handleInterventionSuccess() {
    setInterventionRow(null)
    void loadOrders()
  }

  return (
    <main className="p-6 max-w-7xl mx-auto" dir="rtl">
      <div className="mb-6 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-1">مراقبة الطلبات المباشرة</h1>
          <p className="text-sm text-gray-500">
            يتجدد تلقائيًا كل 10 ثوانٍ — {orders.length} طلب نشط
          </p>
        </div>
        <button
          onClick={() => void loadOrders()}
          className="px-4 py-2 text-sm font-medium bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors"
        >
          تحديث الآن
        </button>
      </div>

      {loadError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
          {loadError}
        </div>
      )}

      {orders.length === 0 && !loadError ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <p className="text-gray-400 text-lg">لا توجد طلبات نشطة الآن</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-sm" role="table" aria-label="جدول الطلبات النشطة">
            <thead className="bg-gray-50 text-gray-600 font-medium">
              <tr>
                <th className="px-4 py-3 text-right">رقم الطلب</th>
                <th className="px-4 py-3 text-right">الحي</th>
                <th className="px-4 py-3 text-right">المحلات</th>
                <th className="px-4 py-3 text-right">المندوب</th>
                <th className="px-4 py-3 text-right">العميل</th>
                <th className="px-4 py-3 text-right">الوقت المنقضي</th>
                <th className="px-4 py-3 text-right">الحالة</th>
                <th className="px-4 py-3 text-right">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orders.map((row) => (
                <OrderRow
                  key={row.orderId}
                  row={row}
                  onRowClick={() => void handleRowClick(row)}
                  onIntervene={(e) => {
                    e.stopPropagation()
                    setInterventionRow(row)
                  }}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail panel */}
      {selectedRow && (
        <div
          className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
          onClick={() => { setSelectedRow(null); setTimeline(null) }}
          role="presentation"
        >
          <div onClick={(e) => e.stopPropagation()} role="presentation">
            {timelineLoading ? (
              <div className="bg-white rounded-xl p-8 text-center text-gray-400">جاري التحميل...</div>
            ) : timeline ? (
              <TimelinePanel
                timeline={timeline}
                onClose={() => { setSelectedRow(null); setTimeline(null) }}
              />
            ) : (
              <div className="bg-white rounded-xl p-8 text-center text-red-500">
                فشل تحميل التفاصيل
              </div>
            )}
          </div>
        </div>
      )}

      {/* Manual intervention modal */}
      {interventionRow && (
        <InterventionModal
          row={interventionRow}
          token={token}
          onClose={() => setInterventionRow(null)}
          onSuccess={handleInterventionSuccess}
        />
      )}
    </main>
  )
}

// ─── Order Row ─────────────────────────────────────────────────────────────────

function OrderRow({
  row,
  onRowClick,
  onIntervene,
}: {
  row: AdminOrderMonitoringRow
  onRowClick: () => void
  onIntervene: (e: React.MouseEvent) => void
}) {
  const isStuck = row.isStuckPending

  return (
    <tr
      onClick={onRowClick}
      className={`cursor-pointer transition-colors ${
        isStuck ? 'bg-red-50 hover:bg-red-100' : 'bg-white hover:bg-gray-50'
      }`}
      role="row"
      aria-label={`طلب ${row.orderId.slice(0, 8)}`}
    >
      <td className="px-4 py-3 font-mono text-xs text-gray-500">{row.orderId.slice(0, 8)}…</td>
      <td className="px-4 py-3 text-gray-700">{row.neighborhoodName}</td>
      <td className="px-4 py-3 text-gray-700">{row.merchantNames}</td>
      <td className="px-4 py-3 text-gray-600">{row.driverDisplay ?? '—'}</td>
      <td className="px-4 py-3 text-gray-600 font-mono">{row.customerPhone}</td>
      <td className="px-4 py-3 text-gray-600">{formatElapsed(row.elapsedSeconds)}</td>
      <td className="px-4 py-3">
        {isStuck ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">
            متأخر - لم يقبل أحد
          </span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
            {STATUS_LABEL[row.status] ?? row.status}
          </span>
        )}
      </td>
      <td className="px-4 py-3">
        <button
          onClick={onIntervene}
          className="px-3 py-1 text-xs font-medium bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg transition-colors"
        >
          تدخل يدوي
        </button>
      </td>
    </tr>
  )
}
