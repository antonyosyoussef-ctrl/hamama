/**
 * Merchant Detail Page — Story 15-1: Admin Merchant Reports
 *
 * Shows full BI detail for a single merchant:
 *  - KPIs: orders, revenue, avg order, cancellation %, products, wallet
 *  - Recent 20 orders table
 *  - Link to manage products
 */
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { MerchantBiDetail } from '@hamama/shared-types'

const API_URL = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
const ADMIN_TOKEN = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

async function fetchMerchantDetail(merchantId: string): Promise<MerchantBiDetail | null> {
  try {
    const res = await fetch(`${API_URL}/api/v1/admin/bi/merchants/${encodeURIComponent(merchantId)}`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      cache: 'no-store',
    })
    if (!res.ok) return null
    const json = (await res.json()) as { data: { merchant: MerchantBiDetail } }
    return json.data.merchant
  } catch {
    return null
  }
}

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function MerchantDetailPage({ params }: PageProps) {
  const { id } = await params
  const merchant = await fetchMerchantDetail(id)
  if (!merchant) notFound()

  const statusColor = merchant.isActive
    ? 'bg-green-100 text-green-800'
    : 'bg-red-100 text-red-800'

  const tierColor: Record<string, string> = {
    trial: 'bg-yellow-100 text-yellow-800',
    basic: 'bg-blue-100 text-blue-800',
    premium: 'bg-purple-100 text-purple-800',
  }

  return (
    <main className="p-8 max-w-5xl mx-auto" dir="rtl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link href="/merchants" className="text-sm text-blue-600 hover:underline mb-1 block">
            ← قائمة المحلات
          </Link>
          <h1 className="text-2xl font-bold">{merchant.merchantName}</h1>
          <p className="text-gray-500 text-sm mt-1">{merchant.neighborhoodName}</p>
        </div>
        <div className="flex gap-2">
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${statusColor}`}>
            {merchant.isActive ? 'نشط' : 'غير نشط'}
          </span>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${tierColor[merchant.subscriptionTier] ?? 'bg-gray-100 text-gray-700'}`}>
            {merchant.subscriptionTier}
          </span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
        <KpiCard label="إجمالي الطلبات" value={merchant.totalOrders.toLocaleString('ar-EG')} />
        <KpiCard label="إجمالي الإيرادات" value={`${merchant.totalRevenueEgp.toLocaleString('ar-EG', { minimumFractionDigits: 2 })} ج.م`} />
        <KpiCard label="متوسط قيمة الطلب" value={`${merchant.avgOrderValueEgp.toLocaleString('ar-EG', { minimumFractionDigits: 2 })} ج.م`} />
        <KpiCard label="نسبة الإلغاء" value={`${merchant.cancellationRatePct}%`} highlight={merchant.cancellationRatePct > 20} />
        <KpiCard label="المنتجات المتاحة" value={`${merchant.availableProducts} / ${merchant.totalProducts}`} />
        <KpiCard label="رصيد المحفظة" value={`${merchant.walletBalanceEgp.toLocaleString('ar-EG', { minimumFractionDigits: 2 })} ج.م`} />
      </div>

      {/* Manage Products Link */}
      <div className="mb-8">
        <Link
          href={`/merchants/${id}/products`}
          className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-medium px-5 py-2 rounded-lg"
        >
          إدارة منتجات المحل →
        </Link>
      </div>

      {/* Recent Orders */}
      <section>
        <h2 className="text-lg font-semibold mb-3">آخر 20 طلب</h2>
        {merchant.recentOrders.length === 0 ? (
          <p className="text-gray-400 text-sm">لا توجد طلبات بعد.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-100 text-gray-600 text-right">
                <tr>
                  <th className="px-4 py-3">رقم الطلب</th>
                  <th className="px-4 py-3">الحالة</th>
                  <th className="px-4 py-3">القيمة</th>
                  <th className="px-4 py-3">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {merchant.recentOrders.map((order) => (
                  <tr key={order.orderId} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">
                      <Link href={`/orders?orderId=${order.orderId}`} className="text-blue-600 hover:underline">
                        {order.orderId.slice(0, 8)}…
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3">{order.totalAmount.toLocaleString('ar-EG', { minimumFractionDigits: 2 })} ج.م</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">
                      {new Date(order.createdAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}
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

function KpiCard({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${highlight ? 'border-red-300 bg-red-50' : 'border-gray-200 bg-white'}`}>
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className={`text-xl font-bold ${highlight ? 'text-red-700' : 'text-gray-900'}`}>{value}</p>
    </div>
  )
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: 'انتظار', color: 'bg-yellow-100 text-yellow-800' },
  confirmed: { label: 'مؤكد', color: 'bg-blue-100 text-blue-800' },
  preparing: { label: 'جاري التحضير', color: 'bg-orange-100 text-orange-800' },
  ready_for_pickup: { label: 'جاهز', color: 'bg-purple-100 text-purple-800' },
  in_delivery: { label: 'في الطريق', color: 'bg-indigo-100 text-indigo-800' },
  delivered: { label: 'تم التوصيل', color: 'bg-green-100 text-green-800' },
  cancelled: { label: 'ملغي', color: 'bg-red-100 text-red-800' },
}

function OrderStatusBadge({ status }: { status: string }) {
  const s = STATUS_LABELS[status] ?? { label: status, color: 'bg-gray-100 text-gray-700' }
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.color}`}>{s.label}</span>
}
