'use server'

/**
 * Admin City Detail Page — Story 12.8: Multi-City Expansion Controls
 *
 * Shows city details: name, governorate, launch status with a toggle form,
 * list of neighborhoods, and an add-neighborhood form.
 *
 * AC3: Admin can update launch status and add neighborhoods.
 * NFR-02.6: Every status change writes a CityAuditLog entry (server-side).
 */

import { revalidatePath } from 'next/cache'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { City, CityLaunchStatus } from '@hamama/shared-types'

// ─── Server Action: Update Launch Status ──────────────────────────────────────

async function handleUpdateStatus(cityId: string, formData: FormData): Promise<void> {
  'use server'
  const launchStatus = formData.get('launchStatus') as CityLaunchStatus
  const notes = (formData.get('notes') as string) ?? undefined

  if (!launchStatus) throw new Error('حالة الإطلاق مطلوبة')

  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  const res = await fetch(`${apiUrl}/api/v1/admin/cities/${cityId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ launchStatus, notes }),
  })

  if (!res.ok) {
    const err = (await res.json()) as { message?: string }
    throw new Error(err.message ?? 'فشل تحديث حالة المدينة')
  }

  revalidatePath(`/cities/${cityId}`)
  revalidatePath('/cities')
}

// ─── Server Action: Add Neighborhood ─────────────────────────────────────────

async function handleAddNeighborhood(cityId: string, formData: FormData): Promise<void> {
  'use server'
  const displayNameAr = formData.get('displayNameAr') as string
  const latitude = Number(formData.get('latitude'))
  const longitude = Number(formData.get('longitude'))

  if (!displayNameAr?.trim()) throw new Error('اسم الحي مطلوب')

  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  const res = await fetch(`${apiUrl}/api/v1/admin/cities/${cityId}/neighborhoods`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      displayNameAr,
      latitude: isNaN(latitude) ? 30.0 : latitude,
      longitude: isNaN(longitude) ? 31.0 : longitude,
    }),
  })

  if (!res.ok) {
    const err = (await res.json()) as { message?: string }
    throw new Error(err.message ?? 'فشل إضافة الحي')
  }

  revalidatePath(`/cities/${cityId}`)
}

// ─── Data Fetching ─────────────────────────────────────────────────────────────

async function loadCity(cityId: string): Promise<City | null> {
  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  try {
    const res = await fetch(`${apiUrl}/api/v1/admin/cities/${cityId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store',
    })
    if (!res.ok) return null
    const json = (await res.json()) as { data: City }
    return json.data
  } catch {
    return null
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function launchStatusLabel(status: CityLaunchStatus): string {
  switch (status) {
    case 'live':
      return 'شغّال'
    case 'soft_launch':
      return 'تجربة'
    default:
      return 'مش متاح'
  }
}

function launchStatusBadge(status: CityLaunchStatus): string {
  switch (status) {
    case 'live':
      return 'bg-green-100 text-green-800'
    case 'soft_launch':
      return 'bg-yellow-100 text-yellow-800'
    default:
      return 'bg-gray-100 text-gray-600'
  }
}

// ─── Page Component ────────────────────────────────────────────────────────────

interface CityDetailPageProps {
  params: { id: string }
}

export default async function CityDetailPage({ params }: CityDetailPageProps) {
  const city = await loadCity(params.id)

  if (!city) {
    notFound()
  }

  // Bind server actions to this city's ID
  const updateStatus = handleUpdateStatus.bind(null, city.id)
  const addNeighborhood = handleAddNeighborhood.bind(null, city.id)

  return (
    <main className="p-6 max-w-4xl mx-auto" dir="rtl">
      {/* Breadcrumb */}
      <nav className="mb-4 text-sm text-gray-500">
        <Link href="/cities" className="hover:underline text-amber-600">
          المدن
        </Link>
        {' / '}
        <span className="text-gray-900">{city.nameAr}</span>
      </nav>

      {/* City Header */}
      <div className="flex items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{city.nameAr}</h1>
          <p className="text-sm text-gray-500">{city.nameEn} — {city.governorate}</p>
          {city.launchedAt && (
            <p className="text-xs text-gray-400 mt-1">
              تاريخ الإطلاق: {new Date(city.launchedAt).toLocaleDateString('ar-EG')}
            </p>
          )}
        </div>
        <span
          className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${launchStatusBadge(city.launchStatus)}`}
        >
          {launchStatusLabel(city.launchStatus)}
        </span>
      </div>

      {/* Update Launch Status Form */}
      <section className="bg-white border border-gray-200 rounded-lg p-6 mb-8">
        <h2 className="text-lg font-semibold mb-4">تحديث حالة الإطلاق</h2>
        <form action={updateStatus} className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">الحالة الجديدة</label>
            <select
              name="launchStatus"
              defaultValue={city.launchStatus}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white"
            >
              <option value="unlaunched">مش متاح</option>
              <option value="soft_launch">تجربة (Soft Launch)</option>
              <option value="live">شغّال (Live)</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">ملاحظات (اختياري)</label>
            <input
              name="notes"
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              placeholder="سبب التغيير..."
            />
          </div>
          <div className="col-span-2">
            <button
              type="submit"
              className="bg-amber-600 text-white px-6 py-2 rounded font-medium hover:bg-amber-700 transition-colors"
            >
              حفظ التغيير
            </button>
            <p className="text-xs text-gray-400 mt-1">
              كل تغيير بيتسجل تلقائياً في سجل التدقيق (Audit Log).
            </p>
          </div>
        </form>
      </section>

      {/* Neighborhoods */}
      <section className="bg-white border border-gray-200 rounded-lg p-6 mb-8">
        <h2 className="text-lg font-semibold mb-4">
          الأحياء ({city.neighborhoods?.length ?? 0})
        </h2>

        {city.neighborhoods && city.neighborhoods.length > 0 ? (
          <ul className="divide-y divide-gray-100 mb-6">
            {city.neighborhoods.map((n) => (
              <li key={n.id} className="py-2 flex items-center justify-between">
                <span className="text-sm text-gray-900">{n.displayNameAr}</span>
                <span className="text-xs text-gray-400 font-mono">{n.id.slice(0, 8)}…</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-400 mb-6">لا توجد أحياء مضافة بعد.</p>
        )}

        {/* Add Neighborhood Form */}
        <h3 className="text-sm font-semibold text-gray-700 mb-3">إضافة حي جديد</h3>
        <form action={addNeighborhood} className="grid grid-cols-3 gap-3">
          <div className="col-span-3">
            <label className="block text-sm font-medium text-gray-700 mb-1">اسم الحي (عربي)</label>
            <input
              name="displayNameAr"
              required
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              placeholder="المعادي"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">خط العرض</label>
            <input
              name="latitude"
              type="number"
              step="0.0000001"
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              placeholder="29.96"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">خط الطول</label>
            <input
              name="longitude"
              type="number"
              step="0.0000001"
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              placeholder="31.25"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full bg-green-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-green-700 transition-colors"
            >
              إضافة
            </button>
          </div>
        </form>
      </section>
    </main>
  )
}
