'use client'

/**
 * Exports Page — Story 9.4: Platform Data CSV Export
 *
 * Admin page for exporting orders, users, and earnings data as CSV.
 *
 * AC1: Export type selector, date range, neighborhood filter, tصدير CSV button.
 * AC2: Supports orders, users, and earnings export types.
 * AC3: CSV uses UTF-8 BOM — Arabic headers display correctly in Excel.
 * AC4: Date range >90 days → async warning shown, job dispatched, admin notified.
 * AC5: Protected by admin token (enforced by backend AdminGuard).
 * AC6: PII discipline enforced at backend; sensitive fields excluded.
 */

import { useState } from 'react'
import type { AdminExportResponse, AdminExportType } from '@hamama/shared-types'

// ─── Config ────────────────────────────────────────────────────────────────────

const API_BASE =
  typeof window !== 'undefined'
    ? (process.env['NEXT_PUBLIC_BACKEND_URL'] ?? 'http://localhost:3001')
    : 'http://localhost:3001'

// ─── Constants ─────────────────────────────────────────────────────────────────

const EXPORT_TYPE_LABELS: Record<AdminExportType, string> = {
  orders: 'الطلبات',
  users: 'المستخدمون',
  earnings: 'الأرباح',
}

const ASYNC_THRESHOLD_DAYS = 90

// ─── Helpers ──────────────────────────────────────────────────────────────────

function daysBetween(from: string, to: string): number {
  if (!from || !to) return 0
  return (
    (new Date(to).getTime() - new Date(from).getTime()) / (1000 * 60 * 60 * 24)
  )
}

function triggerCsvDownload(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// ─── Component ─────────────────────────────────────────────────────────────────

export default function ExportsPage() {
  const [exportType, setExportType] = useState<AdminExportType>('orders')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [neighborhoodId, setNeighborhoodId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [asyncJobId, setAsyncJobId] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const days = daysBetween(dateFrom, dateTo)
  const isLargeRange = days > ASYNC_THRESHOLD_DAYS

  const handleExport = async () => {
    setError(null)
    setSuccessMsg(null)
    setAsyncJobId(null)

    if (!dateFrom || !dateTo) {
      setError('يرجى تحديد نطاق التاريخ')
      return
    }

    if (new Date(dateFrom) > new Date(dateTo)) {
      setError('تاريخ البداية يجب أن يكون قبل تاريخ النهاية')
      return
    }

    setLoading(true)

    try {
      const params = new URLSearchParams({
        dateFrom,
        dateTo,
        ...(neighborhoodId ? { neighborhoodId } : {}),
      })

      const adminToken =
        typeof window !== 'undefined'
          ? (window.localStorage.getItem('adminToken') ?? '')
          : ''

      const res = await fetch(
        `${API_BASE}/api/v1/admin/export/${exportType}?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${adminToken}`,
          },
        },
      )

      if (!res.ok) {
        const body = (await res.json()) as { message?: string }
        throw new Error(body.message ?? 'فشل التصدير')
      }

      const data = (await res.json()) as AdminExportResponse

      if (data.async) {
        setAsyncJobId(data.jobId)
        setSuccessMsg(data.message)
      } else {
        triggerCsvDownload(data.csv, data.filename)
        setSuccessMsg('تم التصدير بنجاح — جارٍ تنزيل الملف')
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'حدث خطأ غير متوقع'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="max-w-2xl mx-auto p-6" dir="rtl">
      <h1 className="text-2xl font-bold mb-6">تصدير بيانات المنصة</h1>

      {/* Export Type Selector — AC1 */}
      <section className="mb-5">
        <label className="block text-sm font-medium mb-2">نوع التصدير</label>
        <div className="flex gap-3">
          {(Object.keys(EXPORT_TYPE_LABELS) as AdminExportType[]).map((t) => (
            <button
              key={t}
              onClick={() => setExportType(t)}
              className={`px-4 py-2 rounded border text-sm font-medium transition-colors ${
                exportType === t
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
              }`}
            >
              {EXPORT_TYPE_LABELS[t]}
            </button>
          ))}
        </div>
      </section>

      {/* Date Range — AC1 */}
      <section className="mb-5">
        <label className="block text-sm font-medium mb-2">نطاق التاريخ</label>
        <div className="flex gap-3 items-center">
          <div className="flex flex-col gap-1 flex-1">
            <span className="text-xs text-gray-500">من</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="border border-gray-300 rounded px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1 flex-1">
            <span className="text-xs text-gray-500">إلى</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="border border-gray-300 rounded px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Neighborhood Filter — AC1 */}
      <section className="mb-5">
        <label className="block text-sm font-medium mb-2">
          فلترة حسب الحي{' '}
          <span className="text-gray-400 text-xs font-normal">(اختياري)</span>
        </label>
        <input
          type="text"
          placeholder="معرّف الحي (UUID) — اتركه فارغاً لكل الأحياء"
          value={neighborhoodId}
          onChange={(e) => setNeighborhoodId(e.target.value)}
          className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
        />
      </section>

      {/* Large-range warning — AC4 */}
      {isLargeRange && (
        <div
          role="alert"
          className="mb-5 bg-yellow-50 border border-yellow-300 text-yellow-800 rounded px-4 py-3 text-sm"
        >
          التصدير قد يستغرق دقيقة — النطاق المحدد أكبر من {ASYNC_THRESHOLD_DAYS} يوماً.
          سيتم تشغيل المهمة في الخلفية وإشعارك عند الاكتمال.
        </div>
      )}

      {/* Export button */}
      <button
        onClick={() => void handleExport()}
        disabled={loading}
        className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-semibold py-3 rounded text-base transition-colors"
      >
        {loading ? 'جارٍ التصدير…' : 'تصدير CSV'}
      </button>

      {/* Error state */}
      {error && (
        <div
          role="alert"
          className="mt-4 bg-red-50 border border-red-300 text-red-700 rounded px-4 py-3 text-sm"
        >
          {error}
        </div>
      )}

      {/* Success state — sync download or async job */}
      {successMsg && !error && (
        <div
          role="status"
          className="mt-4 bg-green-50 border border-green-300 text-green-800 rounded px-4 py-3 text-sm"
        >
          {successMsg}
          {asyncJobId && (
            <p className="mt-1 text-xs text-green-600">
              معرّف المهمة: {asyncJobId}
            </p>
          )}
        </div>
      )}
    </main>
  )
}
