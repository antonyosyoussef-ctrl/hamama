'use server'

/**
 * Merchants Page — Story 9.2: Merchant Approval Workflow
 *                  Story 9.5: Manual Payout Override with Audit Log
 *
 * Admin Dashboard: Pending Merchant Approval Queue + Manual Earnings Adjustment.
 * Server Component — fetches pending merchants from backend API.
 * Server Actions — approve/reject/adjust without client-side JS.
 *
 * AC1: Shows shop name, category, GPS location, phone, product count, field agent.
 * AC2: Admin approves → is_active = true + push/SMS activation notice + audit log.
 * AC3: Admin rejects → notification with reason + audit log.
 * AC4: Rejection requires selecting a reason from dropdown.
 * Story 9.5 AC1–6: Manual earnings adjustment form with audit history badge.
 */

import { revalidatePath } from 'next/cache'
import {
  MerchantApprovalRejectionReason,
  REJECTION_REASON_LABELS,
  ADJUSTMENT_REASON_LABELS,
} from '@hamama/shared-types'
import type { MerchantApprovalApplication } from '@hamama/shared-types'
import type {
  ManualAdjustmentReason,
  ManualAdjustmentTransaction,
} from '@hamama/shared-types'

// ─── Server Actions (module-level — required for Next.js 15 Server Actions) ──

async function handleApprove(formData: FormData): Promise<void> {
  'use server'
  const merchantId = formData.get('merchantId') as string
  const note = formData.get('note') as string | null

  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  const res = await fetch(`${apiUrl}/api/v1/admin/merchants/${merchantId}/approve`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ note: note?.trim() || undefined }),
  })

  if (!res.ok) {
    const err = await res.json() as { message?: string }
    throw new Error(err.message ?? 'Approval failed')
  }

  revalidatePath('/merchants')
}

async function handleReject(formData: FormData): Promise<void> {
  'use server'
  const merchantId = formData.get('merchantId') as string
  const reason = formData.get('reason') as string

  if (!reason?.trim()) {
    throw new Error('سبب الرفض مطلوب')
  }

  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  const res = await fetch(`${apiUrl}/api/v1/admin/merchants/${merchantId}/reject`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ reason }),
  })

  if (!res.ok) {
    const err = await res.json() as { message?: string }
    throw new Error(err.message ?? 'Rejection failed')
  }

  revalidatePath('/merchants')
}

async function handleMerchantAdjustment(formData: FormData): Promise<void> {
  'use server'

  const targetId = formData.get('targetId') as string
  const amountStr = formData.get('amountEGP') as string
  const reason = formData.get('reason') as string
  const notes = formData.get('notes') as string

  if (!targetId?.trim() || !amountStr?.trim() || !reason?.trim() || !notes?.trim()) {
    throw new Error('جميع الحقول مطلوبة')
  }

  const amountEGP = parseFloat(amountStr)
  if (isNaN(amountEGP) || amountEGP === 0) {
    throw new Error('المبلغ يجب أن يكون رقماً غير صفري')
  }

  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  const res = await fetch(`${apiUrl}/api/v1/admin/payout/adjustment`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      targetType: 'merchant',
      targetId,
      amountEGP,
      reason,
      notes: notes.trim(),
    }),
  })

  if (!res.ok) {
    const err = await res.json() as { message?: string }
    throw new Error(err.message ?? 'فشل التعديل')
  }

  revalidatePath('/merchants')
}

// ─── Data Fetching ─────────────────────────────────────────────────────────────

async function getPendingMerchants(): Promise<MerchantApprovalApplication[]> {
  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  try {
    const res = await fetch(`${apiUrl}/api/v1/admin/merchants/pending`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store', // Always fresh — approval queue must be real-time
    })

    if (!res.ok) return []
    const json = await res.json() as { data: MerchantApprovalApplication[] }
    return json.data
  } catch {
    return []
  }
}

async function getMerchantAdjustmentHistory(merchantId: string): Promise<ManualAdjustmentTransaction[]> {
  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  try {
    const res = await fetch(
      `${apiUrl}/api/v1/admin/payout/adjustment/history?targetType=merchant&targetId=${encodeURIComponent(merchantId)}`,
      { headers: { Authorization: `Bearer ${adminToken}` }, cache: 'no-store' },
    )
    if (!res.ok) return []
    const json = await res.json() as { data: ManualAdjustmentTransaction[] }
    return json.data ?? []
  } catch {
    return []
  }
}

// ─── Page Component ────────────────────────────────────────────────────────────

export default async function MerchantsPage() {
  const merchants = await getPendingMerchants()

  return (
    <main className="p-8 max-w-5xl mx-auto" dir="rtl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-1">طلبات تفعيل المحلات</h1>
        <p className="text-gray-500 text-sm">
          المحلات المنتظرة موافقة الإدارة — {merchants.length} طلب
        </p>
      </div>

      {merchants.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <p className="text-gray-400 text-lg">✅ لا يوجد طلبات معلّقة</p>
          <p className="text-gray-300 text-sm mt-2">كل الطلبات اتراجعت</p>
        </div>
      ) : (
        <div className="space-y-4">
          {merchants.map((merchant) => (
            <MerchantCard key={merchant.id} merchant={merchant} />
          ))}
        </div>
      )}
    </main>
  )
}

// ─── Merchant Card Component ──────────────────────────────────────────────────

async function MerchantCard({ merchant }: { merchant: MerchantApprovalApplication }) {
  const history = await getMerchantAdjustmentHistory(merchant.id)
  const registeredDate = new Date(merchant.createdAt).toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const mapsUrl =
    merchant.lat != null && merchant.lng != null
      ? `https://www.google.com/maps?q=${merchant.lat},${merchant.lng}`
      : null

  const categoryLabel: Record<string, string> = {
    groceries: 'بقالة',
    bakery: 'مخبوزات',
    dairy: 'ألبان',
    vegetables: 'خضروات',
    pharmacy: 'صيدلية',
    other: 'أخرى',
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        {/* Merchant Info */}
        <div className="flex-1 min-w-0 space-y-1">
          <h2 className="text-lg font-semibold text-gray-900 truncate">
            {merchant.name || '(بدون اسم — جاري الإعداد)'}
          </h2>

          {/* Category */}
          {merchant.category && (
            <p className="text-gray-600 text-sm">
              🏪 {categoryLabel[merchant.category] ?? merchant.category}
            </p>
          )}

          {/* Phone */}
          <p className="text-gray-500 text-sm">
            📱 {merchant.phone}
          </p>

          {/* Product count */}
          <p className="text-gray-500 text-sm">
            📦 {merchant.productCount} منتج
          </p>

          {/* GPS location */}
          {mapsUrl ? (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-blue-600 hover:underline text-sm"
            >
              📍 عرض الموقع على الخريطة
            </a>
          ) : (
            <p className="text-gray-300 text-sm">📍 لا يوجد موقع GPS</p>
          )}

          {/* Field agent */}
          {merchant.fieldAgentPhone ? (
            <p className="text-gray-400 text-xs">
              👤 مندوب الإضافة: {merchant.fieldAgentPhone}
            </p>
          ) : (
            <p className="text-gray-300 text-xs">👤 لا يوجد مندوب مرتبط</p>
          )}

          <p className="text-gray-400 text-xs">سُجّل في: {registeredDate}</p>
          <p className="text-gray-300 text-xs font-mono">ID: {merchant.id}</p>
        </div>

        {/* Action Badge */}
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 whitespace-nowrap">
          ⏳ في انتظار المراجعة
        </span>
      </div>

      {/* Action Forms — use hidden merchantId field to pass context to module-level Server Actions */}
      <div className="mt-6 flex flex-col sm:flex-row gap-3">
        {/* Approve Form */}
        <form action={handleApprove} className="flex-1">
          <input type="hidden" name="merchantId" value={merchant.id} />
          <input
            type="text"
            name="note"
            placeholder="ملاحظة داخلية (اختياري)"
            className="w-full mb-2 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
          />
          <button
            type="submit"
            className="w-full px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            ✅ قبول وتفعيل
          </button>
        </form>

        {/* Reject Form — reason is a required dropdown (AC4) */}
        <form action={handleReject} className="flex-1">
          <input type="hidden" name="merchantId" value={merchant.id} />
          <select
            name="reason"
            required
            defaultValue=""
            className="w-full mb-2 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 bg-white"
          >
            <option value="" disabled>اختار سبب الرفض (مطلوب)</option>
            {Object.values(MerchantApprovalRejectionReason).map((reason) => (
              <option key={reason} value={reason}>
                {REJECTION_REASON_LABELS[reason]}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="w-full px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            ❌ رفض الطلب
          </button>
        </form>
      </div>

      {/* Manual Earnings Adjustment — Story 9.5 AC1, AC2 */}
      <details className="mt-4">
        <summary className="cursor-pointer inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-800 list-none">
          ✏️ تعديل يدوي على الأرباح
        </summary>
        <div className="mt-4 bg-gray-50 rounded-lg p-4 border border-gray-200">
          <form action={handleMerchantAdjustment} className="space-y-3">
            <input type="hidden" name="targetId" value={merchant.id} />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                المبلغ (جنيه) — موجب لإضافة، سالب لخصم
              </label>
              <input
                type="number"
                name="amountEGP"
                step="0.01"
                required
                placeholder="مثال: 100.00 أو -50.00"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                السبب
              </label>
              <select
                name="reason"
                required
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">— اختر السبب —</option>
                {(Object.entries(ADJUSTMENT_REASON_LABELS) as [ManualAdjustmentReason, string][]).map(
                  ([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ),
                )}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ملاحظات (5–500 حرف)
              </label>
              <textarea
                name="notes"
                required
                minLength={5}
                maxLength={500}
                rows={3}
                placeholder="اكتب تفاصيل سبب التعديل..."
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded p-3 text-sm text-yellow-800">
              ⚠️ هذا الإجراء سيغير رصيد المحل فوراً ولا يمكن التراجع عنه تلقائياً.
            </div>

            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-md px-4 py-2 text-sm font-medium transition-colors"
            >
              تأكيد التعديل
            </button>
          </form>
        </div>
      </details>

      {/* Adjustment History — Story 9.5 AC6 */}
      {history.length > 0 && (
        <div className="mt-4 space-y-2">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">سجل التعديلات</p>
          {history.map((adj) => {
            const isCredit = adj.amountEGP > 0
            const formattedDate = new Date(adj.createdAt).toLocaleDateString('ar-EG', {
              year: 'numeric', month: 'short', day: 'numeric',
              hour: '2-digit', minute: '2-digit',
            })
            return (
              <div
                key={adj.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2 text-sm"
              >
                <div className="flex items-center gap-2">
                  <span className="shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold bg-yellow-200 text-yellow-800">
                    تعديل يدوي
                  </span>
                  <span className="text-gray-700">
                    {ADJUSTMENT_REASON_LABELS[adj.reason as ManualAdjustmentReason] ?? adj.reason}
                  </span>
                  <span className="text-gray-400 text-xs">{formattedDate}</span>
                </div>
                <span className={`font-semibold ${isCredit ? 'text-green-600' : 'text-red-600'}`}>
                  {isCredit ? '+' : ''}{adj.amountEGP.toFixed(2)} جنيه
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
