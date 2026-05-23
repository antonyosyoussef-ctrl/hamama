'use server'

/**
 * Dark Store Detail Page — Story 12.7: Dark Store Pilot Fulfillment
 *
 * Admin view for a single dark store:
 * - Update operating hours, coverage neighborhoods, active status
 * - Bulk upsert inventory (stock level + ETA per product)
 *
 * AC1: Every write creates an audit log entry (NFR-02.6).
 * AC4: Inventory editor with inline editing (UX-DR21 skeleton loading via Next.js Suspense).
 */

import { revalidatePath } from 'next/cache'
import { notFound } from 'next/navigation'
import type { DarkStore, DarkStoreInventoryItem, DarkStoreInventoryResponse } from '@hamama/shared-types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function apiBase(): string {
  return process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
}
function adminToken(): string {
  return process.env['ADMIN_SERVICE_TOKEN'] ?? ''
}

// ─── Server Actions ────────────────────────────────────────────────────────────

async function handleUpdate(id: string, formData: FormData): Promise<void> {
  'use server'
  const neighborhoodCoverageIds = (formData.get('neighborhoodCoverageIds') as string)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const open = formData.get('open') as string
  const close = formData.get('close') as string
  const isActive = formData.get('isActive') === 'on'

  const res = await fetch(`${apiBase()}/api/v1/admin/dark-stores/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken()}`,
    },
    body: JSON.stringify({
      isActive,
      operatingHours: { open, close },
      neighborhoodCoverageIds,
    }),
  })

  if (!res.ok) {
    const err = await res.json() as { message?: string }
    throw new Error(err.message ?? 'فشل تحديث البيانات')
  }
  revalidatePath(`/dark-stores/${id}`)
}

async function handleUpsertInventory(id: string, formData: FormData): Promise<void> {
  'use server'
  const rawItems = formData.get('items') as string
  let items: Array<{ productId: string; stockLevel: number; isAvailable: boolean; etaMinutes: number }>
  try {
    items = JSON.parse(rawItems) as typeof items
  } catch {
    throw new Error('صيغة JSON غير صحيحة')
  }

  const res = await fetch(`${apiBase()}/api/v1/admin/dark-stores/${id}/inventory`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken()}`,
    },
    body: JSON.stringify({ items }),
  })

  if (!res.ok) {
    const err = await res.json() as { message?: string }
    throw new Error(err.message ?? 'فشل تحديث المخزون')
  }
  revalidatePath(`/dark-stores/${id}`)
}

// ─── Data Fetching ─────────────────────────────────────────────────────────────

async function loadDarkStore(id: string): Promise<DarkStore | null> {
  try {
    const res = await fetch(`${apiBase()}/api/v1/admin/dark-stores/${id}`, {
      headers: { Authorization: `Bearer ${adminToken()}` },
      cache: 'no-store',
    })
    if (!res.ok) return null
    const json = await res.json() as { data: DarkStore }
    return json.data
  } catch {
    return null
  }
}

async function loadInventory(id: string): Promise<DarkStoreInventoryItem[]> {
  try {
    const res = await fetch(`${apiBase()}/api/v1/admin/dark-stores/${id}/inventory`, {
      headers: { Authorization: `Bearer ${adminToken()}` },
      cache: 'no-store',
    })
    if (!res.ok) return []
    const json = await res.json() as { data: DarkStoreInventoryResponse }
    return json.data.items
  } catch {
    return []
  }
}

// ─── Page Component ─────────────────────────────────────────────────────────────

export default async function DarkStoreDetailPage({
  params,
}: {
  params: { id: string }
}) {
  const [store, inventory] = await Promise.all([
    loadDarkStore(params.id),
    loadInventory(params.id),
  ])

  if (!store) notFound()

  const updateWithId = handleUpdate.bind(null, params.id)
  const upsertWithId = handleUpsertInventory.bind(null, params.id)

  return (
    <main className="p-6 max-w-4xl mx-auto" dir="rtl">
      <div className="mb-6">
        <a href="/dark-stores" className="text-sm text-amber-600 hover:underline">← قائمة محلات حمامة</a>
        <h1 className="text-2xl font-bold text-gray-900 mt-2">{store.nameAr}</h1>
        <p className="text-sm text-gray-500 mt-1">{store.city} · {store.id}</p>
      </div>

      {/* Update Form */}
      <section className="bg-white border border-gray-200 rounded-lg p-6 mb-8">
        <h2 className="text-lg font-semibold mb-4">تعديل إعدادات المحل</h2>
        <form action={updateWithId} className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">الأحياء المغطاة (IDs مفصولة بفاصلة)</label>
            <input
              name="neighborhoodCoverageIds"
              required
              defaultValue={store.neighborhoodCoverageIds.join(', ')}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">يفتح</label>
            <input
              name="open"
              type="time"
              required
              defaultValue={store.operatingHours.open}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">يغلق</label>
            <input
              name="close"
              type="time"
              required
              defaultValue={store.operatingHours.close}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
            />
          </div>
          <div className="col-span-2 flex items-center gap-2">
            <input
              name="isActive"
              type="checkbox"
              id="isActive"
              defaultChecked={store.isActive}
              className="h-4 w-4 text-amber-600 border-gray-300 rounded"
            />
            <label htmlFor="isActive" className="text-sm text-gray-700">المحل نشط</label>
          </div>
          <div className="col-span-2">
            <button
              type="submit"
              className="bg-amber-600 text-white px-6 py-2 rounded font-medium hover:bg-amber-700 transition-colors"
            >
              حفظ التعديلات
            </button>
          </div>
        </form>
      </section>

      {/* Inventory Table */}
      <section className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">المخزون الحالي</h2>
          <span className="text-sm text-gray-500">{inventory.length} منتج</span>
        </div>

        {inventory.length === 0 ? (
          <div className="text-center text-gray-400 py-10">
            <p>لا توجد منتجات في المخزون بعد</p>
            <p className="text-xs mt-1">استخدم API لرفع مخزون أولي بصيغة JSON</p>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200 text-sm mb-6">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-right font-medium text-gray-500">المنتج</th>
                <th className="px-4 py-3 text-right font-medium text-gray-500">الكمية</th>
                <th className="px-4 py-3 text-right font-medium text-gray-500">متاح</th>
                <th className="px-4 py-3 text-right font-medium text-gray-500">وقت التحضير (دقيقة)</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {inventory.map((item) => (
                <tr key={item.productId} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{item.productId}</td>
                  <td className="px-4 py-3 text-gray-700">{item.stockLevel}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                      item.isAvailable ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}>
                      {item.isAvailable ? 'نعم' : 'لا'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{item.etaMinutes} دقيقة</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Bulk JSON Upsert */}
        <form action={upsertWithId} className="mt-4 border-t pt-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            رفع/تحديث مخزون (JSON)
          </label>
          <p className="text-xs text-gray-400 mb-2">
            {'مثال: [{"productId":"uuid","stockLevel":50,"isAvailable":true,"etaMinutes":30}]'}
          </p>
          <textarea
            name="items"
            rows={5}
            placeholder='[{"productId":"...","stockLevel":50,"isAvailable":true,"etaMinutes":30}]'
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm font-mono text-xs"
            required
          />
          <button
            type="submit"
            className="mt-3 bg-gray-800 text-white px-5 py-2 rounded font-medium hover:bg-gray-900 transition-colors"
          >
            تحديث المخزون
          </button>
        </form>
      </section>
    </main>
  )
}
