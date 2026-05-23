'use client'

/**
 * Content Management Page — Story 15-7 (AC3, AC4)
 *
 * Admin page for managing policy content.
 * - Lists all policies with version history.
 * - Edit bodyAr, summaryAr, title, version in textarea form.
 * - Publish button archives previous version and makes new one live.
 * - Draft policies are shown with "مسودة" badge; published ones with "منشور".
 *
 * AC3: Admin can edit policy text and publish it; drafts never shown to customers.
 * AC4: Publishing archives previous version; version history preserved.
 *
 * Protected by admin session (backend enforces AdminGuard on all /admin routes).
 */

import { useCallback, useEffect, useState } from 'react'

const API_BASE =
  typeof window !== 'undefined'
    ? (process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:3000')
    : 'http://localhost:3000'

interface PolicyContent {
  id: string
  key: string
  title: string
  bodyAr: string
  summaryAr: string
  version: string
  publishedAt: string | null
  archivedAt: string | null
  createdAt: string
}

// ─── Draft Form ───────────────────────────────────────────────────────────────

const EMPTY_FORM = {
  key: 'failed_delivery_policy',
  title: '',
  bodyAr: '',
  summaryAr: '',
  version: '',
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('ar-EG', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

async function adminFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const token =
    typeof window !== 'undefined'
      ? (localStorage.getItem('hamama_admin_token') ?? '')
      : ''
  return fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {}),
    },
  })
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ContentManagementPage() {
  const [policies, setPolicies] = useState<PolicyContent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<PolicyContent | null>(null)

  const [form, setForm] = useState(EMPTY_FORM)
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create')
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [showPublishConfirm, setShowPublishConfirm] = useState(false)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // ─── Load policies ──────────────────────────────────────────────────────────

  const loadPolicies = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await adminFetch('/admin/policy')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = (await res.json()) as PolicyContent[]
      setPolicies(data)
    } catch (e) {
      setError('فشل تحميل السياسات')
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void loadPolicies() }, [loadPolicies])

  // ─── Select policy for editing ──────────────────────────────────────────────

  const handleSelectPolicy = useCallback((policy: PolicyContent) => {
    setSelected(policy)
    setForm({
      key: policy.key,
      title: policy.title,
      bodyAr: policy.bodyAr,
      summaryAr: policy.summaryAr,
      version: policy.version,
    })
    setFormMode('edit')
    setSuccessMsg(null)
  }, [])

  const handleNewDraft = useCallback(() => {
    setSelected(null)
    setForm(EMPTY_FORM)
    setFormMode('create')
    setSuccessMsg(null)
  }, [])

  // ─── Save (create or update) ────────────────────────────────────────────────

  const handleSave = useCallback(async () => {
    if (!form.key || !form.bodyAr || !form.summaryAr || !form.title || !form.version) {
      setError('يرجى ملء جميع الحقول')
      return
    }
    setSaving(true)
    setError(null)
    try {
      if (formMode === 'create') {
        const res = await adminFetch('/admin/policy', {
          method: 'POST',
          body: JSON.stringify(form),
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const created = (await res.json()) as PolicyContent
        setPolicies((prev) => [created, ...prev])
        setSelected(created)
        setFormMode('edit')
        setSuccessMsg('تم حفظ المسودة بنجاح')
      } else if (selected) {
        if (selected.publishedAt) {
          setError('لا يمكن تعديل سياسة منشورة — أنشئ مسودة جديدة')
          return
        }
        const res = await adminFetch(`/admin/policy/${selected.id}`, {
          method: 'PATCH',
          body: JSON.stringify(form),
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const updated = (await res.json()) as PolicyContent
        setPolicies((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
        setSelected(updated)
        setSuccessMsg('تم تحديث المسودة بنجاح')
      }
    } catch (e) {
      setError('فشل حفظ السياسة')
      console.error(e)
    } finally {
      setSaving(false)
    }
  }, [form, formMode, selected])

  // ─── Publish ────────────────────────────────────────────────────────────────

  const handleConfirmPublish = useCallback(async () => {
    if (!selected) return
    setShowPublishConfirm(false)
    setPublishing(true)
    setError(null)
    try {
      const res = await adminFetch(`/admin/policy/${selected.id}/publish`, {
        method: 'POST',
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setSuccessMsg('تم النشر بنجاح — السياسة الجديدة مرئية للعملاء الآن')
      await loadPolicies()
      setSelected(null)
      setFormMode('create')
      setForm(EMPTY_FORM)
    } catch (e) {
      setError('فشل نشر السياسة')
      console.error(e)
    } finally {
      setPublishing(false)
    }
  }, [selected, loadPolicies])

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <div dir="rtl" className="p-6 max-w-7xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">إدارة المحتوى</h1>

      {/* Success banner */}
      {successMsg && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-800 text-sm">
          ✅ {successMsg}
          <button
            className="mr-4 text-green-600 hover:underline text-xs"
            onClick={() => setSuccessMsg(null)}
          >
            إخفاء
          </button>
        </div>
      )}

      {/* Error banner */}
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
          ❌ {error}
          <button
            className="mr-4 text-red-600 hover:underline text-xs"
            onClick={() => setError(null)}
          >
            إغلاق
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── Left: Version history table ─────────────────────────────────── */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-gray-700">سجل الإصدارات</h2>
            <button
              className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              onClick={handleNewDraft}
            >
              + مسودة جديدة
            </button>
          </div>

          {loading ? (
            <div className="text-center py-8 text-gray-500">جاري التحميل...</div>
          ) : policies.length === 0 ? (
            <div className="text-center py-8 text-gray-400">لا توجد سياسات — أنشئ مسودة جديدة</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-100 text-gray-600">
                    <th className="p-2 text-right font-medium">الإصدار</th>
                    <th className="p-2 text-right font-medium">الحالة</th>
                    <th className="p-2 text-right font-medium">تاريخ النشر</th>
                    <th className="p-2 text-right font-medium">تاريخ الأرشفة</th>
                  </tr>
                </thead>
                <tbody>
                  {policies.map((p) => {
                    const isPublished = !!p.publishedAt && !p.archivedAt
                    const isArchived = !!p.archivedAt
                    const isDraft = !p.publishedAt
                    return (
                      <tr
                        key={p.id}
                        className={`border-t cursor-pointer hover:bg-gray-50 ${selected?.id === p.id ? 'bg-blue-50' : ''}`}
                        onClick={() => handleSelectPolicy(p)}
                      >
                        <td className="p-2">
                          <span className="font-mono text-xs">{p.version}</span>
                          <div className="text-xs text-gray-400">{p.title}</div>
                        </td>
                        <td className="p-2">
                          {isPublished && (
                            <span className="inline-block px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs font-medium">
                              منشور
                            </span>
                          )}
                          {isArchived && (
                            <span className="inline-block px-2 py-0.5 bg-gray-100 text-gray-500 rounded text-xs">
                              مؤرشَف
                            </span>
                          )}
                          {isDraft && (
                            <span className="inline-block px-2 py-0.5 bg-yellow-100 text-yellow-700 rounded text-xs">
                              مسودة
                            </span>
                          )}
                        </td>
                        <td className="p-2 text-xs text-gray-500">{formatDate(p.publishedAt)}</td>
                        <td className="p-2 text-xs text-gray-400">{formatDate(p.archivedAt)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── Right: Editor form ──────────────────────────────────────────── */}
        <div>
          <h2 className="text-lg font-semibold text-gray-700 mb-3">
            {formMode === 'create' ? 'إنشاء مسودة جديدة' : `تعديل: ${selected?.version ?? ''}`}
            {selected?.publishedAt && (
              <span className="mr-2 text-sm text-amber-600">⚠️ السياسة منشورة — لا يمكن تعديلها</span>
            )}
          </h2>

          <div className="space-y-4">
            {/* Key (read-only; always failed_delivery_policy for now) */}
            <div>
              <label className="block text-xs text-gray-500 mb-1">المفتاح</label>
              <input
                type="text"
                value={form.key}
                onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm font-mono bg-gray-50"
                readOnly={formMode === 'edit'}
                placeholder="failed_delivery_policy"
              />
            </div>

            {/* Title */}
            <div>
              <label className="block text-xs text-gray-500 mb-1">العنوان (عربي)</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm"
                placeholder="سياسة الفشل في التوصيل"
                disabled={!!selected?.publishedAt}
              />
            </div>

            {/* Version */}
            <div>
              <label className="block text-xs text-gray-500 mb-1">رقم الإصدار</label>
              <input
                type="text"
                value={form.version}
                onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm font-mono"
                placeholder="1.0"
                disabled={!!selected?.publishedAt}
              />
            </div>

            {/* Summary */}
            <div>
              <label className="block text-xs text-gray-500 mb-1">
                الملخص (≤ 3 أسطر — يظهر في تأكيد الطلب)
              </label>
              <textarea
                value={form.summaryAr}
                onChange={(e) => setForm((f) => ({ ...f, summaryAr: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm leading-relaxed resize-y"
                rows={3}
                placeholder="ملخص مختصر للسياسة..."
                disabled={!!selected?.publishedAt}
              />
            </div>

            {/* Full body */}
            <div>
              <label className="block text-xs text-gray-500 mb-1">
                النص الكامل (Markdown مدعوم — يظهر عند فتح الـ Accordion)
              </label>
              <textarea
                value={form.bodyAr}
                onChange={(e) => setForm((f) => ({ ...f, bodyAr: e.target.value }))}
                className="w-full border rounded-lg px-3 py-2 text-sm leading-relaxed font-mono resize-y"
                rows={12}
                placeholder="النص الكامل للسياسة باللغة العربية..."
                disabled={!!selected?.publishedAt}
              />
              <p className="text-xs text-gray-400 mt-1">
                يدعم: **نص غامق** ، - قائمة نقطية ، ## عنوان
              </p>
            </div>

            {/* Action buttons */}
            {!selected?.publishedAt && (
              <div className="flex gap-3 pt-2">
                <button
                  className="flex-1 py-2 bg-gray-700 text-white rounded-lg text-sm hover:bg-gray-800 disabled:opacity-50"
                  onClick={() => void handleSave()}
                  disabled={saving}
                >
                  {saving ? '...' : formMode === 'create' ? 'حفظ مسودة' : 'تحديث المسودة'}
                </button>

                {formMode === 'edit' && selected && !selected.publishedAt && (
                  <button
                    className="flex-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50"
                    onClick={() => setShowPublishConfirm(true)}
                    disabled={publishing}
                  >
                    {publishing ? '...' : '🚀 نشر'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Publish confirmation dialog */}
      {showPublishConfirm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-xl" dir="rtl">
            <h3 className="text-lg font-bold text-gray-900 mb-3">تأكيد النشر</h3>
            <p className="text-sm text-gray-600 mb-4">
              سيتم تطبيق هذه السياسة على جميع الطلبات الجديدة.
              النسخة المنشورة حالياً ستنتقل إلى الأرشيف.
            </p>
            <p className="text-xs text-amber-600 mb-6">
              ⚠️ لا يمكن التراجع عن هذا الإجراء — تأكد من مراجعة النص أولاً.
            </p>
            <div className="flex gap-3">
              <button
                className="flex-1 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700"
                onClick={() => void handleConfirmPublish()}
              >
                نشر الآن
              </button>
              <button
                className="flex-1 py-2 border rounded-lg text-sm text-gray-600 hover:bg-gray-50"
                onClick={() => setShowPublishConfirm(false)}
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
