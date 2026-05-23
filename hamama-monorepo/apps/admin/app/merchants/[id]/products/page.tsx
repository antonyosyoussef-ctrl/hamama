/**
 * Admin Merchant Products Page — Story 15-2: Admin Manages Merchant Products
 *
 * Allows admin to:
 *  - View all products for a specific merchant
 *  - Add a new product (name, price, category, photo URL)
 *  - Toggle product availability
 *  - Delete a product
 *
 * Server Component + Server Actions (Next.js 15).
 */
import { revalidatePath } from 'next/cache'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { AdminMerchantProductRow } from '@hamama/shared-types'

const API_URL = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
const ADMIN_TOKEN = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}/api/v1${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ADMIN_TOKEN}`,
        ...(init?.headers ?? {}),
      },
      cache: 'no-store',
    })
    if (!res.ok) return null
    const json = (await res.json()) as { data: T }
    return json.data
  } catch {
    return null
  }
}

// ─── Server Actions ───────────────────────────────────────────────────────────

async function handleAddProduct(formData: FormData): Promise<void> {
  'use server'
  const merchantId = formData.get('merchantId') as string
  const name = (formData.get('name') as string).trim()
  const price = parseFloat(formData.get('price') as string)
  const category = formData.get('category') as string
  const photoUrl = (formData.get('photoUrl') as string | null)?.trim() || null

  if (!name || !price || !category) return

  await fetch(`${API_URL}/api/v1/admin/merchants/${merchantId}/products`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ADMIN_TOKEN}`,
    },
    body: JSON.stringify({ name, price, category, photoUrl }),
  })

  revalidatePath(`/merchants/${merchantId}/products`)
}

async function handleToggleAvailability(formData: FormData): Promise<void> {
  'use server'
  const merchantId = formData.get('merchantId') as string
  const productId = formData.get('productId') as string
  const isAvailable = formData.get('isAvailable') === 'true'

  await fetch(`${API_URL}/api/v1/admin/merchants/${merchantId}/products/${productId}/availability`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ADMIN_TOKEN}`,
    },
    body: JSON.stringify({ isAvailable }),
  })

  revalidatePath(`/merchants/${merchantId}/products`)
}

async function handleDeleteProduct(formData: FormData): Promise<void> {
  'use server'
  const merchantId = formData.get('merchantId') as string
  const productId = formData.get('productId') as string

  await fetch(`${API_URL}/api/v1/admin/merchants/${merchantId}/products/${productId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
  })

  revalidatePath(`/merchants/${merchantId}/products`)
}

// ─── Product Categories ───────────────────────────────────────────────────────

const CATEGORIES = [
  { value: 'groceries', label: 'بقالة' },
  { value: 'bakery', label: 'مخبوزات' },
  { value: 'dairy', label: 'ألبان وبيض' },
  { value: 'vegetables', label: 'خضروات وفاكهة' },
  { value: 'pharmacy', label: 'صيدلية' },
  { value: 'other', label: 'أخرى' },
]

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.value, c.label]),
)

// ─── Page ─────────────────────────────────────────────────────────────────────

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function MerchantProductsPage({ params }: PageProps) {
  const { id: merchantId } = await params

  const result = await fetchJson<{ products: AdminMerchantProductRow[]; total: number }>(
    `/admin/merchants/${merchantId}/products`,
  )
  if (result === null) notFound()

  const { products } = result

  return (
    <main className="p-8 max-w-5xl mx-auto" dir="rtl">
      {/* Header */}
      <div className="mb-6">
        <Link href={`/merchants/${merchantId}`} className="text-sm text-blue-600 hover:underline mb-1 block">
          ← تفاصيل المحل
        </Link>
        <h1 className="text-2xl font-bold">إدارة منتجات المحل</h1>
        <p className="text-gray-500 text-sm mt-1">{products.length} منتج</p>
      </div>

      {/* Add Product Form */}
      <section className="mb-8 bg-white border border-gray-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold mb-4">إضافة منتج جديد</h2>
        <form action={handleAddProduct} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input type="hidden" name="merchantId" value={merchantId} />

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">اسم المنتج *</label>
            <input
              name="name"
              required
              maxLength={255}
              placeholder="مثال: عيش بلدي"
              className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">السعر (ج.م) *</label>
            <input
              name="price"
              type="number"
              required
              min="0.01"
              step="0.01"
              placeholder="0.00"
              className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">الفئة *</label>
            <select
              name="category"
              required
              className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">اختر الفئة</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">رابط الصورة (اختياري)</label>
            <input
              name="photoUrl"
              type="url"
              placeholder="https://..."
              className="border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-6 py-2 rounded-lg text-sm"
            >
              + إضافة المنتج
            </button>
          </div>
        </form>
      </section>

      {/* Products Table */}
      <section>
        <h2 className="text-lg font-semibold mb-3">قائمة المنتجات</h2>
        {products.length === 0 ? (
          <p className="text-gray-400 text-sm">لا توجد منتجات بعد. أضف أول منتج من النموذج أعلاه.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-100 text-gray-600 text-right">
                <tr>
                  <th className="px-4 py-3">الصورة</th>
                  <th className="px-4 py-3">اسم المنتج</th>
                  <th className="px-4 py-3">الفئة</th>
                  <th className="px-4 py-3">السعر</th>
                  <th className="px-4 py-3">متاح؟</th>
                  <th className="px-4 py-3">آخر تحديث</th>
                  <th className="px-4 py-3">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50 text-right">
                    <td className="px-4 py-3">
                      {product.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={product.photoUrl} alt={product.name} className="w-10 h-10 rounded-lg object-cover" />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-gray-200 flex items-center justify-center text-gray-400 text-xs">
                          لا صورة
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium">{product.name}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {CATEGORY_LABELS[product.category] ?? product.category}
                    </td>
                    <td className="px-4 py-3">
                      {Number(product.price).toLocaleString('ar-EG', { minimumFractionDigits: 2 })} ج.م
                    </td>
                    <td className="px-4 py-3">
                      <form action={handleToggleAvailability}>
                        <input type="hidden" name="merchantId" value={merchantId} />
                        <input type="hidden" name="productId" value={product.id} />
                        <input type="hidden" name="isAvailable" value={String(!product.isAvailable)} />
                        <button
                          type="submit"
                          className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
                            product.isAvailable
                              ? 'bg-green-100 text-green-800 hover:bg-green-200'
                              : 'bg-red-100 text-red-800 hover:bg-red-200'
                          }`}
                        >
                          {product.isAvailable ? 'متاح' : 'غير متاح'}
                        </button>
                      </form>
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs">
                      {new Date(product.updatedAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="px-4 py-3">
                      <form action={handleDeleteProduct} className="inline">
                        <input type="hidden" name="merchantId" value={merchantId} />
                        <input type="hidden" name="productId" value={product.id} />
                        <button
                          type="submit"
                          className="text-red-500 hover:text-red-700 text-xs font-medium"
                        >
                          حذف
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}
