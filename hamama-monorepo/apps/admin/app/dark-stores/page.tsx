'use server'

/**
 * Dark Stores Admin Page — Story 12.7: Dark Store Pilot Fulfillment
 *
 * Lists all dark stores and provides a form to create new ones.
 * Server Component with Server Action for create.
 *
 * AC1: Admin can configure dark-store location, city, neighborhood coverage,
 *      GPS, operating hours. Every write creates an audit log entry (NFR-02.6).
 */

import { revalidatePath } from 'next/cache'
import Link from 'next/link'
import type { DarkStoreListResponse } from '@hamama/shared-types'

// ─── Server Action: Create Dark Store ─────────────────────────────────────────

async function handleCreate(formData: FormData): Promise<void> {
  'use server'
  const nameAr = formData.get('nameAr') as string
  const city = formData.get('city') as string
  const neighborhoodCoverageIds = (formData.get('neighborhoodCoverageIds') as string)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const gpsLat = Number(formData.get('gpsLat'))
  const gpsLng = Number(formData.get('gpsLng'))
  const open = formData.get('open') as string
  const close = formData.get('close') as string

  if (!nameAr?.trim()) throw new Error('اسم المحل مطلوب')
  if (!city?.trim()) throw new Error('المدينة مطلوبة')
  if (neighborhoodCoverageIds.length === 0) throw new Error('الأحياء المغطاة مطلوبة')
  if (!open || !close) throw new Error('ساعات العمل مطلوبة')

  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  const res = await fetch(`${apiUrl}/api/v1/admin/dark-stores`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      nameAr,
      city,
      neighborhoodCoverageIds,
      gpsLat: isNaN(gpsLat) ? 30.0 : gpsLat,
      gpsLng: isNaN(gpsLng) ? 31.0 : gpsLng,
      operatingHours: { open, close },
    }),
  })

  if (!res.ok) {
    const err = await res.json() as { message?: string }
    throw new Error(err.message ?? 'فشل إنشاء محل حمامة')
  }

  revalidatePath('/dark-stores')
}

// ─── Data Fetching ─────────────────────────────────────────────────────────────

async function loadDarkStores(): Promise<DarkStoreListResponse> {
  const apiUrl = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
  const adminToken = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

  try {
    const res = await fetch(`${apiUrl}/api/v1/admin/dark-stores`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store',
    })
    if (!res.ok) return { darkStores: [], total: 0 }
    const json = await res.json() as { data: DarkStoreListResponse }
    return json.data
  } catch {
    return { darkStores: [], total: 0 }
  }
}

// ─── Page Component ─────────────────────────────────────────────────────────────

export default async function DarkStoresPage() {
  const { darkStores, total } = await loadDarkStores()

  return (
    <main className="p-6 max-w-5xl mx-auto" dir="rtl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">محلات حمامة (Dark Stores)</h1>
          <p className="text-sm text-gray-500 mt-1">{total} محل مجموع</p>
        </div>
      </div>

      {/* Create Form */}
      <section className="bg-white border border-gray-200 rounded-lg p-6 mb-8">
        <h2 className="text-lg font-semibold mb-4">محل حمامة جديد</h2>
        <form action={handleCreate} className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">اسم المحل (عربي)</label>
            <input
              name="nameAr"
              required
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              placeholder="محل حمامة — المعادي"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">المدينة</label>
            <input name="city" required className="w-full border border-gray-300 rounded px-3 py-2 text-sm" placeholder="القاهرة" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">الأحياء المغطاة (IDs مفصولة بفاصلة)</label>
            <input name="neighborhoodCoverageIds" required className="w-full border border-gray-300 rounded px-3 py-2 text-sm" placeholder="uuid1, uuid2" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">خط العرض (gpsLat)</label>
            <input name="gpsLat" type="number" step="0.0000001" required className="w-full border border-gray-300 rounded px-3 py-2 text-sm" placeholder="30.0444" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">خط الطول (gpsLng)</label>
            <input name="gpsLng" type="number" step="0.0000001" required className="w-full border border-gray-300 rounded px-3 py-2 text-sm" placeholder="31.2357" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">يفتح (ساعات العمل)</label>
            <input name="open" type="time" required className="w-full border border-gray-300 rounded px-3 py-2 text-sm" defaultValue="08:00" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">يغلق (ساعات العمل)</label>
            <input name="close" type="time" required className="w-full border border-gray-300 rounded px-3 py-2 text-sm" defaultValue="23:00" />
          </div>
          <div className="col-span-2">
            <button
              type="submit"
              className="bg-amber-600 text-white px-6 py-2 rounded font-medium hover:bg-amber-700 transition-colors"
            >
              إنشاء محل حمامة
            </button>
          </div>
        </form>
      </section>

      {/* Dark Stores List */}
      {darkStores.length === 0 ? (
        <div className="text-center text-gray-400 py-16">
          <p className="text-lg">لا توجد محلات حمامة بعد</p>
          <p className="text-sm mt-1">استخدم النموذج أعلاه لإضافة أول محل تجريبي</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-right font-medium text-gray-500">الاسم</th>
                <th className="px-4 py-3 text-right font-medium text-gray-500">المدينة</th>
                <th className="px-4 py-3 text-right font-medium text-gray-500">الأحياء</th>
                <th className="px-4 py-3 text-right font-medium text-gray-500">ساعات العمل</th>
                <th className="px-4 py-3 text-right font-medium text-gray-500">الحالة</th>
                <th className="px-4 py-3 text-right font-medium text-gray-500"></th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {darkStores.map((ds) => (
                <tr key={ds.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{ds.nameAr}</td>
                  <td className="px-4 py-3 text-gray-600">{ds.city}</td>
                  <td className="px-4 py-3 text-gray-600">{ds.neighborhoodCoverageIds.length} حي</td>
                  <td className="px-4 py-3 text-gray-600">{ds.operatingHours.open} – {ds.operatingHours.close}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                      ds.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}>
                      {ds.isActive ? 'نشط' : 'موقوف'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/dark-stores/${ds.id}`} className="text-amber-600 hover:underline text-sm">
                      تفاصيل
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
