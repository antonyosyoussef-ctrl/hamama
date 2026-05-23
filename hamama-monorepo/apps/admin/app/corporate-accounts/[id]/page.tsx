'use server'

/**
 * Corporate Account Detail Page — Story 12.4: B2B Corporate Catering Accounts
 *
 * Admin Dashboard: Edit company info, limits, and invite members.
 * Server Component + Server Actions.
 *
 * AC1: Edit company name, office address, contact phone.
 * AC2: Configure limits (budget, max qty, blocked windows).
 * AC3: Invite member by phone number with role selection.
 */

import { revalidatePath } from 'next/cache'
import Link from 'next/link'
import type { CorporateAccountResponse } from '@hamama/shared-types'

// ─── Server Action: Update Account ────────────────────────────────────────────

async function handleUpdateAccount(accountId: string, formData: FormData): Promise<void> {
  'use server'
  const companyName = formData.get('companyName') as string
  const officeAddress = formData.get('officeAddress') as string
  const contactPhone = formData.get('contactPhone') as string
  const isActive = formData.get('isActive') === 'true'
  const perOrderBudgetEgp = Number(formData.get('perOrderBudgetEgp'))
  const maxLineQuantity = Number(formData.get('maxLineQuantity'))
  const blockedWindowsRaw = (formData.get('blockedWindows') as string) || '[]'

  let blockedWindows: Array<{ label: string; startHour: number; endHour: number }> = []
  try {
    blockedWindows = JSON.parse(blockedWindowsRaw)
  } catch {
    blockedWindows = []
  }

  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  const res = await fetch(`${apiUrl}/api/v1/admin/corporate-accounts/${encodeURIComponent(accountId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      companyName: companyName?.trim() || undefined,
      officeAddress: officeAddress?.trim() || undefined,
      contactPhone: contactPhone?.trim() || undefined,
      isActive,
      limits: {
        perOrderBudgetEgp: isNaN(perOrderBudgetEgp) ? undefined : perOrderBudgetEgp,
        maxLineQuantity: isNaN(maxLineQuantity) ? undefined : maxLineQuantity,
        blockedWindows,
      },
    }),
  })

  if (!res.ok) {
    const err = await res.json() as { message?: string }
    throw new Error(err.message ?? 'فشل تحديث الحساب')
  }

  revalidatePath(`/corporate-accounts/${accountId}`)
}

// ─── Server Action: Invite Member ─────────────────────────────────────────────

async function handleInviteMember(accountId: string, formData: FormData): Promise<void> {
  'use server'
  const phone = formData.get('phone') as string
  const role = formData.get('role') as string

  if (!phone?.trim()) throw new Error('رقم الهاتف مطلوب')
  if (!role) throw new Error('الدور مطلوب')

  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  const res = await fetch(`${apiUrl}/api/v1/admin/corporate-accounts/${encodeURIComponent(accountId)}/members`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ phone, role }),
  })

  if (!res.ok) {
    const err = await res.json() as { message?: string }
    throw new Error(err.message ?? 'فشل الإضافة')
  }

  revalidatePath(`/corporate-accounts/${accountId}`)
}

// ─── Data Fetching ─────────────────────────────────────────────────────────────

async function loadAccount(id: string): Promise<CorporateAccountResponse | null> {
  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  try {
    const res = await fetch(`${apiUrl}/api/v1/admin/corporate-accounts/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store',
    })
    if (!res.ok) return null
    const json = await res.json() as { data: CorporateAccountResponse }
    return json.data
  } catch {
    return null
  }
}

// ─── Page Props ────────────────────────────────────────────────────────────────

interface PageProps {
  params: Promise<{ id: string }>
}

// ─── Page Component ────────────────────────────────────────────────────────────

export default async function CorporateAccountDetailPage({ params }: PageProps) {
  const { id } = await params
  const account = await loadAccount(id)

  if (!account) {
    return (
      <main className="p-6 max-w-3xl mx-auto" dir="rtl">
        <Link href="/corporate-accounts" className="text-indigo-600 text-sm hover:underline">
          ← العودة للحسابات التجارية
        </Link>
        <p className="mt-8 text-center text-gray-500">الحساب غير موجود</p>
      </main>
    )
  }

  const updateWithId = handleUpdateAccount.bind(null, id)
  const inviteWithId = handleInviteMember.bind(null, id)

  const limits = account.limits
  const blockedWindowsJson = JSON.stringify(limits.blockedWindows ?? [])

  return (
    <main className="p-6 max-w-3xl mx-auto" dir="rtl">
      <div className="mb-6">
        <Link href="/corporate-accounts" className="text-indigo-600 text-sm hover:underline">
          ← العودة للحسابات التجارية
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-2">{account.companyName}</h1>
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium mt-1 ${
            account.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
          }`}
        >
          {account.isActive ? 'نشط' : 'معطّل'}
        </span>
      </div>

      {/* ─── Edit Account Info ─── */}
      <section className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        <h2 className="text-lg font-semibold text-gray-800 mb-4">تعديل بيانات الحساب</h2>
        <form action={updateWithId} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">اسم الشركة</label>
              <input
                name="companyName"
                defaultValue={account.companyName}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-right"
                dir="rtl"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">رقم التواصل</label>
              <input
                name="contactPhone"
                defaultValue={account.contactPhone}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                dir="ltr"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">عنوان المكتب</label>
              <input
                name="officeAddress"
                defaultValue={account.officeAddress}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-right"
                dir="rtl"
              />
            </div>
          </div>

          <h3 className="text-base font-semibold text-gray-700 pt-2">الحدود والقيود</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">حد الميزانية للطلب (ج.م)</label>
              <input
                name="perOrderBudgetEgp"
                type="number"
                min="1"
                defaultValue={limits.perOrderBudgetEgp}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">الحد الأقصى لكمية الصنف</label>
              <input
                name="maxLineQuantity"
                type="number"
                min="1"
                defaultValue={limits.maxLineQuantity}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                dir="ltr"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              النوافذ المحجوبة (JSON)
              <span className="text-xs text-gray-400 mr-2">مصفوفة كائنات: {'{label, startHour, endHour}'}</span>
            </label>
            <textarea
              name="blockedWindows"
              defaultValue={blockedWindowsJson}
              rows={3}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              dir="ltr"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">حالة الحساب</label>
            <select
              name="isActive"
              defaultValue={account.isActive ? 'true' : 'false'}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              dir="rtl"
            >
              <option value="true">نشط</option>
              <option value="false">معطّل</option>
            </select>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              حفظ التعديلات
            </button>
          </div>
        </form>
      </section>

      {/* ─── Members List ─── */}
      <section className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        <h2 className="text-lg font-semibold text-gray-800 mb-4">
          الأعضاء ({account.memberCount})
        </h2>

        {account.members && account.members.length > 0 ? (
          <table className="w-full text-sm mb-4">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-3 py-2 text-right font-semibold text-gray-600">UID</th>
                <th className="px-3 py-2 text-center font-semibold text-gray-600">الدور</th>
                <th className="px-3 py-2 text-center font-semibold text-gray-600">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {account.members.map((member) => (
                <tr key={member.id} className="hover:bg-gray-50">
                  <td className="px-3 py-2 text-gray-600 font-mono text-xs" dir="ltr">
                    {member.customerId.slice(0, 12)}…
                  </td>
                  <td className="px-3 py-2 text-center">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-indigo-100 text-indigo-700">
                      {member.role === 'manager' ? 'مدير' : 'عضو'}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs ${
                        member.status === 'confirmed'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-yellow-100 text-yellow-700'
                      }`}
                    >
                      {member.status === 'confirmed' ? 'مؤكد' : 'معلّق'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-gray-400 mb-4">لا يوجد أعضاء حتى الآن</p>
        )}

        {/* Invite Member Form */}
        <form action={inviteWithId} className="flex gap-3 items-end flex-wrap">
          <div className="flex-1 min-w-48">
            <label className="block text-sm font-medium text-gray-700 mb-1">رقم الهاتف</label>
            <input
              name="phone"
              required
              placeholder="01012345678"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              dir="ltr"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">الدور</label>
            <select
              name="role"
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              dir="rtl"
            >
              <option value="member">عضو</option>
              <option value="manager">مدير</option>
            </select>
          </div>
          <button
            type="submit"
            className="bg-green-600 hover:bg-green-700 text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
          >
            دعوة عضو
          </button>
        </form>
      </section>
    </main>
  )
}
