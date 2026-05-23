'use server'

/**
 * Admin Cities List Page — Story 12.8: Multi-City Expansion Controls
 *
 * Lists all cities with launch status badges and provides a form to
 * add a new city. Clicking a city name navigates to the detail page.
 *
 * AC3: Admin can create cities, manage neighborhoods, update launch status.
 * NFR-02.6: Every status change writes a CityAuditLog entry (done server-side).
 */

import { revalidatePath } from 'next/cache'
import Link from 'next/link'
import type { CityListResponse } from '@hamama/shared-types'

// ─── Server Action: Create City ────────────────────────────────────────────────

async function handleCreateCity(formData: FormData): Promise<void> {
  'use server'
  const nameAr = formData.get('nameAr') as string
  const nameEn = formData.get('nameEn') as string
  const governorate = formData.get('governorate') as string

  if (!nameAr?.trim()) throw new Error('الاسم بالعربي مطلوب')
  if (!nameEn?.trim()) throw new Error('الاسم بالإنجليزي مطلوب')
  if (!governorate?.trim()) throw new Error('المحافظة مطلوبة')

  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  const res = await fetch(`${apiUrl}/api/v1/admin/cities`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ nameAr, nameEn, governorate }),
  })

  if (!res.ok) {
    const err = (await res.json()) as { message?: string }
    throw new Error(err.message ?? 'فشل إنشاء المدينة')
  }

  revalidatePath('/cities')
}

// ─── Data Fetching ─────────────────────────────────────────────────────────────

async function loadCities(): Promise<CityListResponse> {
  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  try {
    const res = await fetch(`${apiUrl}/api/v1/admin/cities`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store',
    })
    if (!res.ok) return { cities: [], total: 0 }
    const json = (await res.json()) as { data: CityListResponse }
    return json.data
  } catch {
    return { cities: [], total: 0 }
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function launchStatusBadge(status: string): string {
  switch (status) {
    case 'live':
      return 'bg-green-100 text-green-800'
    case 'soft_launch':
      return 'bg-yellow-100 text-yellow-800'
    default:
      return 'bg-gray-100 text-gray-600'
  }
}

function launchStatusLabel(status: string): string {
  switch (status) {
    case 'live':
      return 'شغّال'
    case 'soft_launch':
      return 'تجربة'
    default:
      return 'مش متاح'
  }
}

// ─── Page Component ────────────────────────────────────────────────────────────

export default async function CitiesPage() {
  const { cities, total } = await loadCities()

  return (
    <main className="p-6 max-w-5xl mx-auto" dir="rtl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">إدارة المدن</h1>
          <p className="text-sm text-gray-500 mt-1">{total} مدينة مجموع</p>
        </div>
      </div>

      {/* Create City Form */}
      <section className="bg-white border border-gray-200 rounded-lg p-6 mb-8">
        <h2 className="text-lg font-semibold mb-4">إضافة مدينة جديدة</h2>
        <form action={handleCreateCity} className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              اسم المدينة (عربي)
            </label>
            <input
              name="nameAr"
              required
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              placeholder="القاهرة الكبرى"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              City Name (English)
            </label>
            <input
              name="nameEn"
              required
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              placeholder="Greater Cairo"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">المحافظة</label>
            <input
              name="governorate"
              required
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              placeholder="القاهرة"
            />
          </div>
          <div className="col-span-2">
            <button
              type="submit"
              className="bg-amber-600 text-white px-6 py-2 rounded font-medium hover:bg-amber-700 transition-colors"
            >
              إضافة المدينة
            </button>
          </div>
        </form>
      </section>

      {/* Cities List */}
      {cities.length === 0 ? (
        <div className="text-center text-gray-400 py-16">
          <p className="text-lg">لا توجد مدن بعد</p>
          <p className="text-sm mt-1">استخدم النموذج أعلاه لإضافة أول مدينة</p>
        </div>
      ) : (
        <section className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-right px-4 py-3 font-medium text-gray-700">المدينة</th>
                <th className="text-right px-4 py-3 font-medium text-gray-700">المحافظة</th>
                <th className="text-right px-4 py-3 font-medium text-gray-700">حالة الإطلاق</th>
                <th className="text-right px-4 py-3 font-medium text-gray-700">تاريخ الإطلاق</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {cities.map((city) => (
                <tr key={city.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">
                    {city.nameAr}
                    <div className="text-xs text-gray-400">{city.nameEn}</div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{city.governorate}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${launchStatusBadge(city.launchStatus)}`}
                    >
                      {launchStatusLabel(city.launchStatus)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {city.launchedAt
                      ? new Date(city.launchedAt).toLocaleDateString('ar-EG')
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-left">
                    <Link
                      href={`/cities/${city.id}`}
                      className="text-amber-600 hover:underline text-xs"
                    >
                      التفاصيل ←
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </main>
  )
}
