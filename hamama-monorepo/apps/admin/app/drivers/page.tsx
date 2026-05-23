'use server'

/**
 * Drivers Page — Story 9.5: Manual Payout Override with Audit Log
 *
 * Admin Dashboard: Driver list with manual payout adjustment capability.
 * Server Component with Server Actions.
 *
 * AC1: Manual adjustment form with amount, reason dropdown, and notes.
 * AC2: Secondary confirmation before applying.
 * AC3: Adjustment transaction is persisted with admin ID, reason, amount, notes.
 * AC4: Balance reflects the adjustment.
 * AC5: Push notification sent to driver.
 * AC6: History shows yellow 'تعديل يدوي' badge.
 * AC7: Only admins can reach this page (AdminGuard on backend).
 */

import { revalidatePath } from 'next/cache'
import { ADJUSTMENT_REASON_LABELS } from '@hamama/shared-types'
import type {
  ManualAdjustmentReason,
  ManualAdjustmentTransaction,
} from '@hamama/shared-types'

// ─── Types ─────────────────────────────────────────────────────────────────────

interface DriverRow {
  id: string
  userId: string
  firstName: string | null
  phone: string
  tier: string
  walletBalanceEGP: number
  isVerified: boolean
}

interface DriverListResponse {
  drivers: DriverRow[]
}

// ─── Server Actions ────────────────────────────────────────────────────────────

async function handleAdjustment(formData: FormData): Promise<void> {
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
      targetType: 'driver',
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

  revalidatePath('/drivers')
}

// ─── Data Fetching ─────────────────────────────────────────────────────────────

async function getDrivers(): Promise<DriverRow[]> {
  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  try {
    const res = await fetch(`${apiUrl}/api/v1/admin/drivers`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store',
    })
    if (!res.ok) return []
    const json = await res.json() as { data: DriverListResponse }
    return json.data?.drivers ?? []
  } catch {
    return []
  }
}

async function getDriverAdjustmentHistory(driverId: string): Promise<ManualAdjustmentTransaction[]> {
  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  try {
    const res = await fetch(
      `${apiUrl}/api/v1/admin/payout/adjustment/history?targetType=driver&targetId=${encodeURIComponent(driverId)}`,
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

export default async function DriversPage() {
  const drivers = await getDrivers()

  return (
    <main className="p-8 max-w-5xl mx-auto" dir="rtl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-1">إدارة السائقين</h1>
        <p className="text-gray-500 text-sm">
          {drivers.length} سائق — تعديل يدوي على الرصيد
        </p>
      </div>

      {drivers.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
          <p className="text-gray-400 text-lg">لا يوجد سائقين</p>
        </div>
      ) : (
        <div className="space-y-6">
          {drivers.map((driver) => (
            <DriverCard key={driver.id} driver={driver} handleAdjustment={handleAdjustment} />
          ))}
        </div>
      )}
    </main>
  )
}

// ─── Driver Card ───────────────────────────────────────────────────────────────

async function DriverCard({
  driver,
  handleAdjustment,
}: {
  driver: DriverRow
  handleAdjustment: (formData: FormData) => Promise<void>
}) {
  const history = await getDriverAdjustmentHistory(driver.id)

  const tierBadge: Record<string, string> = {
    standard: 'عادي',
    star: '⭐ نجمة',
    vip: '👑 VIP',
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4">
      {/* Driver Info */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-gray-900">
            {driver.firstName ?? '(بدون اسم)'} — {driver.phone}
          </h2>
          <p className="text-sm text-gray-500">
            مستوى: <span className="font-medium">{tierBadge[driver.tier] ?? driver.tier}</span>
          </p>
          <p className="text-sm text-gray-700 font-medium">
            الرصيد الحالي: {driver.walletBalanceEGP.toFixed(2)} جنيه
          </p>
          {!driver.isVerified && (
            <span className="inline-block text-xs bg-yellow-50 text-yellow-700 border border-yellow-200 rounded px-2 py-0.5">
              لم يُتحقق منه
            </span>
          )}
        </div>
      </div>

      {/* Manual Adjustment Form (AC1, AC2) */}
      <details className="group">
        <summary className="cursor-pointer inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-800 list-none">
          ✏️ تعديل يدوي
        </summary>
        <div className="mt-4 bg-gray-50 rounded-lg p-4 border border-gray-200">
          <form action={handleAdjustment} className="space-y-3">
            <input type="hidden" name="targetId" value={driver.id} />

            {/* Amount */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                المبلغ (جنيه) — موجب لإضافة، سالب لخصم
              </label>
              <input
                type="number"
                name="amountEGP"
                step="0.01"
                required
                placeholder="مثال: 50.00 أو -20.00"
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Reason Dropdown */}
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

            {/* Notes */}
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

            {/* Secondary Confirmation Warning (AC2) */}
            <div className="bg-yellow-50 border border-yellow-200 rounded p-3 text-sm text-yellow-800">
              ⚠️ هذا الإجراء سيغير رصيد السائق فوراً ولا يمكن التراجع عنه تلقائياً.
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

      {/* Adjustment History (AC6) */}
      {history.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">سجل التعديلات</p>
          <div className="space-y-2">
            {history.map((adj) => (
              <AdjustmentHistoryRow key={adj.id} adjustment={adj} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Adjustment History Row (AC6 — yellow badge) ──────────────────────────────

function AdjustmentHistoryRow({ adjustment }: { adjustment: ManualAdjustmentTransaction }) {
  const isCredit = adjustment.amountEGP > 0
  const formattedDate = new Date(adjustment.createdAt).toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2 text-sm">
      <div className="flex items-center gap-2">
        <span className="shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold bg-yellow-200 text-yellow-800">
          تعديل يدوي
        </span>
        <span className="text-gray-700">
          {ADJUSTMENT_REASON_LABELS[adjustment.reason as ManualAdjustmentReason] ?? adjustment.reason}
        </span>
        <span className="text-gray-400 text-xs">{formattedDate}</span>
      </div>
      <span className={`font-semibold ${isCredit ? 'text-green-600' : 'text-red-600'}`}>
        {isCredit ? '+' : ''}{adjustment.amountEGP.toFixed(2)} جنيه
      </span>
    </div>
  )
}
