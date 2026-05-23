'use server'

/**
 * Accounts Page — Story 9.3: Account Activation & Deactivation
 *
 * Admin Dashboard: User Account Management
 * Server Component — searches users by phone number from backend API.
 * Server Actions — deactivate/reactivate accounts without client-side JS.
 *
 * AC1: Shows account status (active/suspended/pending), role, and profile metadata.
 * AC2: Admin deactivates → Firebase tokens revoked + guard enforcement.
 * AC3: Admin reactivates → user can log in again on next OTP attempt.
 * AC4: Audit log written for every action.
 * AC5: Reason is required; submission blocked without selection.
 * AC6: All roles covered; self-deactivation of current admin is blocked.
 */

import { revalidatePath } from 'next/cache'
import {
  DeactivationReason,
  DEACTIVATION_REASON_LABELS,
} from '@hamama/shared-types'
import type { AdminAccountSearchResult } from '@hamama/shared-types'

// ─── Server Actions ────────────────────────────────────────────────────────────

async function handleDeactivate(formData: FormData): Promise<void> {
  'use server'
  const uid = formData.get('uid') as string
  const reason = formData.get('reason') as string
  const note = formData.get('note') as string | null

  if (!reason?.trim()) {
    throw new Error('سبب التعطيل مطلوب')
  }

  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  const res = await fetch(`${apiUrl}/api/v1/admin/accounts/${encodeURIComponent(uid)}/deactivate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ reason, note: note?.trim() || undefined }),
  })

  if (!res.ok) {
    const err = await res.json() as { message?: string }
    throw new Error(err.message ?? 'فشل التعطيل')
  }

  revalidatePath('/accounts')
}

async function handleReactivate(formData: FormData): Promise<void> {
  'use server'
  const uid = formData.get('uid') as string
  const reason = formData.get('reason') as string
  const note = formData.get('note') as string | null

  if (!reason?.trim()) {
    throw new Error('سبب التفعيل مطلوب')
  }

  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  const res = await fetch(`${apiUrl}/api/v1/admin/accounts/${encodeURIComponent(uid)}/reactivate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ reason, note: note?.trim() || undefined }),
  })

  if (!res.ok) {
    const err = await res.json() as { message?: string }
    throw new Error(err.message ?? 'فشل التفعيل')
  }

  revalidatePath('/accounts')
}

// ─── Data Fetching ──────────────────────────────────────────────────────────────

async function searchAccount(phone: string): Promise<AdminAccountSearchResult | null> {
  if (!phone?.trim()) return null

  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  try {
    const res = await fetch(
      `${apiUrl}/api/v1/admin/accounts/search?phone=${encodeURIComponent(phone)}`,
      {
        headers: { Authorization: `Bearer ${adminToken}` },
        cache: 'no-store',
      },
    )
    if (!res.ok) return null
    const json = await res.json() as { data: AdminAccountSearchResult }
    return json.data
  } catch {
    return null
  }
}

// ─── Page Component ────────────────────────────────────────────────────────────

interface AccountsPageProps {
  searchParams?: { phone?: string }
}

export default async function AccountsPage({ searchParams }: AccountsPageProps) {
  const phone = searchParams?.phone?.trim() ?? ''
  const account = phone ? await searchAccount(phone) : null

  return (
    <main className="p-8 max-w-3xl mx-auto" dir="rtl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-1">إدارة الحسابات</h1>
        <p className="text-gray-500 text-sm">ابحث بالرقم لتفعيل أو تعطيل أي حساب</p>
      </div>

      {/* Phone Search Form */}
      <form method="GET" className="mb-8 flex gap-3">
        <input
          type="tel"
          name="phone"
          defaultValue={phone}
          placeholder="+201012345678"
          dir="ltr"
          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          className="px-6 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition"
        >
          بحث
        </button>
      </form>

      {/* No result */}
      {phone && !account && (
        <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
          <p className="text-gray-400 text-lg">لم يتم إيجاد حساب بهذا الرقم</p>
        </div>
      )}

      {/* Account Card */}
      {account && (
        <AccountCard
          account={account}
          handleDeactivate={handleDeactivate}
          handleReactivate={handleReactivate}
        />
      )}

      {/* Empty state */}
      {!phone && (
        <div className="bg-white rounded-xl border border-gray-200 p-10 text-center">
          <p className="text-gray-400">ابحث برقم الهاتف لعرض معلومات الحساب</p>
        </div>
      )}
    </main>
  )
}

// ─── Account Card Component ────────────────────────────────────────────────────

const STATUS_LABELS: Record<string, string> = {
  active: 'نشط',
  suspended: 'معطّل',
  pending: 'قيد الانتظار',
}

const STATUS_COLORS: Record<string, string> = {
  active: 'bg-green-100 text-green-800',
  suspended: 'bg-red-100 text-red-800',
  pending: 'bg-yellow-100 text-yellow-800',
}

const ROLE_LABELS: Record<string, string> = {
  customer: 'عميل',
  merchant: 'تاجر',
  driver: 'سائق',
  field_agent: 'مندوب ميداني',
  admin: 'أدمن',
}

function AccountCard({
  account,
  handleDeactivate,
  handleReactivate,
}: {
  account: AdminAccountSearchResult
  handleDeactivate: (formData: FormData) => Promise<void>
  handleReactivate: (formData: FormData) => Promise<void>
}) {
  const createdDate = new Date(account.createdAt).toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const displayName =
    account.merchantName ??
    account.driverName ??
    account.phone

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-gray-900">{displayName}</h2>
          <p className="text-sm text-gray-500" dir="ltr">{account.phone}</p>
          <p className="text-xs text-gray-400">تاريخ التسجيل: {createdDate}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold ${STATUS_COLORS[account.accountStatus] ?? 'bg-gray-100 text-gray-700'}`}
          >
            {STATUS_LABELS[account.accountStatus] ?? account.accountStatus}
          </span>
          <span className="px-3 py-1 rounded-full text-xs bg-blue-50 text-blue-700">
            {ROLE_LABELS[account.role] ?? account.role}
          </span>
        </div>
      </div>

      {/* Action Forms */}
      {account.accountStatus === 'active' || account.accountStatus === 'pending' ? (
        <DeactivateForm uid={account.uid} action={handleDeactivate} />
      ) : (
        <ReactivateForm uid={account.uid} action={handleReactivate} />
      )}
    </div>
  )
}

// ─── Deactivate Form ──────────────────────────────────────────────────────────

function DeactivateForm({
  uid,
  action,
}: {
  uid: string
  action: (formData: FormData) => Promise<void>
}) {
  return (
    <form action={action} className="space-y-3 border-t border-gray-100 pt-4">
      <input type="hidden" name="uid" value={uid} />

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          سبب التعطيل <span className="text-red-500">*</span>
        </label>
        <select
          name="reason"
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-400"
          defaultValue=""
        >
          <option value="" disabled>— اختر سبباً —</option>
          {Object.values(DeactivationReason).map((r) => (
            <option key={r} value={r}>
              {DEACTIVATION_REASON_LABELS[r]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">ملاحظة (اختياري)</label>
        <input
          type="text"
          name="note"
          maxLength={500}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-400"
          placeholder="تفاصيل إضافية..."
        />
      </div>

      <button
        type="submit"
        className="w-full py-2 bg-red-600 text-white rounded-lg text-sm font-semibold hover:bg-red-700 transition"
      >
        تعطيل الحساب
      </button>
    </form>
  )
}

// ─── Reactivate Form ──────────────────────────────────────────────────────────

function ReactivateForm({
  uid,
  action,
}: {
  uid: string
  action: (formData: FormData) => Promise<void>
}) {
  return (
    <form action={action} className="space-y-3 border-t border-gray-100 pt-4">
      <input type="hidden" name="uid" value={uid} />

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          سبب إعادة التفعيل <span className="text-red-500">*</span>
        </label>
        <select
          name="reason"
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
          defaultValue=""
        >
          <option value="" disabled>— اختر سبباً —</option>
          {Object.values(DeactivationReason).map((r) => (
            <option key={r} value={r}>
              {DEACTIVATION_REASON_LABELS[r]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">ملاحظة (اختياري)</label>
        <input
          type="text"
          name="note"
          maxLength={500}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
          placeholder="تفاصيل إضافية..."
        />
      </div>

      <button
        type="submit"
        className="w-full py-2 bg-green-600 text-white rounded-lg text-sm font-semibold hover:bg-green-700 transition"
      >
        إعادة تفعيل الحساب
      </button>
    </form>
  )
}
