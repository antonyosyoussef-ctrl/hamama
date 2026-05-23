'use server'

/**
 * Corporate Accounts Page — Story 12.4: B2B Corporate Catering Accounts
 *
 * Admin Dashboard: Corporate Account Management
 * Server Component — lists all corporate accounts.
 * Server Actions — create account.
 *
 * AC1: Lists accounts with status, member count, and create button.
 * Audit log written for every admin write action.
 */

import { revalidatePath } from 'next/cache'
import Link from 'next/link'
import type { AdminCorporateAccountsResponse, CorporateAccount } from '@hamama/shared-types'

// ─── Server Action: Create Account ────────────────────────────────────────────

async function handleCreateAccount(formData: FormData): Promise<void> {
  'use server'
  const companyName = formData.get('companyName') as string
  const officeAddress = formData.get('officeAddress') as string
  const contactPhone = formData.get('contactPhone') as string
  const defaultNeighborhoodId = formData.get('defaultNeighborhoodId') as string
  const taxRef = (formData.get('taxRef') as string) || undefined
  const billingRef = (formData.get('billingRef') as string) || undefined
  const perOrderBudgetEgp = Number(formData.get('perOrderBudgetEgp'))
  const maxLineQuantity = Number(formData.get('maxLineQuantity'))

  if (!companyName?.trim()) throw new Error('اسم الشركة مطلوب')
  if (!officeAddress?.trim()) throw new Error('عنوان المكتب مطلوب')
  if (!contactPhone?.trim()) throw new Error('رقم التواصل مطلوب')
  if (!defaultNeighborhoodId?.trim()) throw new Error('الحي المطلوب')

  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  const res = await fetch(`${apiUrl}/api/v1/admin/corporate-accounts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      companyName,
      officeAddress,
      contactPhone,
      defaultNeighborhoodId,
      taxRef,
      billingRef,
      limits: {
        perOrderBudgetEgp: isNaN(perOrderBudgetEgp) ? 5000 : perOrderBudgetEgp,
        maxLineQuantity: isNaN(maxLineQuantity) ? 50 : maxLineQuantity,
        blockedWindows: [],
      },
    }),
  })

  if (!res.ok) {
    const err = await res.json() as { message?: string }
    throw new Error(err.message ?? 'فشل إنشاء الحساب التجاري')
  }

  revalidatePath('/corporate-accounts')
}

// ─── Data Fetching ─────────────────────────────────────────────────────────────

async function loadAccounts(): Promise<AdminCorporateAccountsResponse> {
  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  try {
    const res = await fetch(`${apiUrl}/api/v1/admin/corporate-accounts`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store',
    })
    if (!res.ok) return { accounts: [], total: 0 }
    const json = await res.json() as { data: AdminCorporateAccountsResponse }
    return json.data
  } catch {
    return { accounts: [], total: 0 }
  }
}

// ─── Page Component ────────────────────────────────────────────────────────────

export default async function CorporateAccountsPage() {
  const { accounts, total } = await loadAccounts()

  return (
    <main className="p-6 max-w-5xl mx-auto" dir="rtl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">الحسابات التجارية</h1>
          <p className="text-sm text-gray-500 mt-1">{total} حساب مجموع</p>
        </div>
      </div>

      {/* Create Account Form */}
      <section className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        <h2 className="text-lg font-semibold text-gray-800 mb-4">إنشاء حساب تجاري جديد</h2>
        <form action={handleCreateAccount} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">اسم الشركة *</label>
            <input
              name="companyName"
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-right"
              placeholder="مثال: شركة النور للمقاولات"
              dir="rtl"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">رقم التواصل *</label>
            <input
              name="contactPhone"
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="01012345678"
              dir="ltr"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">عنوان المكتب *</label>
            <input
              name="officeAddress"
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-right"
              placeholder="مثال: 15 شارع الجمهورية، المعادي، القاهرة"
              dir="rtl"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">معرّف الحي الافتراضي (UUID) *</label>
            <input
              name="defaultNeighborhoodId"
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              dir="ltr"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">الرقم الضريبي (اختياري)</label>
            <input
              name="taxRef"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              dir="ltr"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">حد الميزانية للطلب (ج.م)</label>
            <input
              name="perOrderBudgetEgp"
              type="number"
              min="1"
              defaultValue="5000"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              dir="ltr"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">الحد الأقصى لكمية الصنف الواحد</label>
            <input
              name="maxLineQuantity"
              type="number"
              min="1"
              defaultValue="50"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              dir="ltr"
            />
          </div>
          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              إنشاء الحساب
            </button>
          </div>
        </form>
      </section>

      {/* Accounts Table */}
      <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-4 py-3 text-right font-semibold text-gray-600">الشركة</th>
              <th className="px-4 py-3 text-right font-semibold text-gray-600">التواصل</th>
              <th className="px-4 py-3 text-center font-semibold text-gray-600">الأعضاء</th>
              <th className="px-4 py-3 text-center font-semibold text-gray-600">الحالة</th>
              <th className="px-4 py-3 text-center font-semibold text-gray-600">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {accounts.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                  لا توجد حسابات تجارية بعد
                </td>
              </tr>
            )}
            {accounts.map((account: CorporateAccount) => (
              <tr key={account.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3">
                  <p className="font-medium text-gray-900 text-right">{account.companyName}</p>
                  <p className="text-xs text-gray-400 text-right mt-0.5">{account.officeAddress}</p>
                </td>
                <td className="px-4 py-3 text-gray-600 text-right" dir="ltr">
                  {account.contactPhone}
                </td>
                <td className="px-4 py-3 text-center text-gray-600">
                  {account.memberCount}
                </td>
                <td className="px-4 py-3 text-center">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      account.isActive
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {account.isActive ? 'نشط' : 'معطّل'}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <Link
                    href={`/corporate-accounts/${account.id}`}
                    className="text-indigo-600 hover:text-indigo-800 text-sm font-medium"
                  >
                    عرض التفاصيل
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  )
}
