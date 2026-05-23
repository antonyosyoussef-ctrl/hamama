/**
 * Admin BI Reports Page — Story 13-5 + Story 15-3 + Story 15-4
 *
 * Server component with tabs:
 *   1. City KPI
 *   2. Retention Cohorts
 *   3. Driver Payouts (+ CSV download)
 *   4. Neighborhood Funnel
 *   5. تقارير المحلات
 *   6. تسوية التوصيل (delivery fee settlement) — Story 15-3
 *   7. إحصائيات OTP — Story 15-4
 */
import Link from 'next/link'
import type {
  CityKpiSummary,
  RetentionCohortRow,
  DriverPayoutRow,
  NeighborhoodFunnel,
  MerchantBiSummary,
  MerchantDeliveryFeeSummaryRow,
} from '@hamama/shared-types'

const API_URL = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
const ADMIN_TOKEN = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

async function fetchBi<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}/api/v1${path}`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      cache: 'no-store',
    })
    if (!res.ok) return null
    const json = (await res.json()) as { data: T }
    return json.data
  } catch {
    return null
  }
}

interface PageProps {
  searchParams: Promise<{ cityId?: string; neighborhoodId?: string; days?: string; tab?: string }>
}

export default async function BiPage({ searchParams }: PageProps) {
  const params = await searchParams
  const cityId = params.cityId ?? ''
  const neighborhoodId = params.neighborhoodId ?? ''
  const days = parseInt(params.days ?? '30', 10) || 30
  const tab = params.tab ?? 'kpi'

  const [kpiData, retentionData, payoutsData, funnelData, merchantsData, deliveryFeesData, otpStatsData] = await Promise.all([
    cityId
      ? fetchBi<{ kpi: CityKpiSummary }>(`/admin/bi/city-kpi?cityId=${encodeURIComponent(cityId)}&days=${days}`)
      : null,
    cityId
      ? fetchBi<{ cohorts: RetentionCohortRow[] }>(`/admin/bi/retention?cityId=${encodeURIComponent(cityId)}`)
      : null,
    cityId
      ? fetchBi<{ payouts: DriverPayoutRow[] }>(`/admin/bi/driver-payouts?cityId=${encodeURIComponent(cityId)}&days=${days}`)
      : null,
    neighborhoodId
      ? fetchBi<{ funnel: NeighborhoodFunnel }>(`/admin/bi/neighborhood-funnel?neighborhoodId=${encodeURIComponent(neighborhoodId)}`)
      : null,
    fetchBi<{ merchants: MerchantBiSummary[] }>('/admin/bi/merchants'),
    fetchBi<{ summary: MerchantDeliveryFeeSummaryRow[] }>('/admin/bi/delivery-fees'),
    fetchBi<{
      rows: Array<{ date: string; primaryDelivered: number; secondaryDelivered: number; failed: number; avgDurationMs: number | null }>
      totals: { primaryDelivered: number; secondaryDelivered: number; failed: number }
    }>(`/admin/bi/otp-stats?days=${days}`),
  ])

  const csvDownloadUrl = cityId
    ? `${API_URL}/api/v1/admin/bi/driver-payouts/csv?cityId=${encodeURIComponent(cityId)}&days=${days}&token=${ADMIN_TOKEN}`
    : null

  const tabs = [
    { key: 'kpi', label: 'City KPI' },
    { key: 'retention', label: 'Retention' },
    { key: 'payouts', label: 'Driver Payouts' },
    { key: 'funnel', label: 'Neighborhood Funnel' },
    { key: 'merchants', label: 'تقارير المحلات' },
    { key: 'delivery-fees', label: 'تسوية التوصيل' },
    { key: 'otp-stats', label: 'إحصائيات OTP' },
  ]

  return (
    <main className="p-8 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">BI Reports</h1>

      {/* Filters */}
      <form method="GET" className="flex flex-wrap gap-4 mb-6 items-end">
        <input type="hidden" name="tab" value={tab} />
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-gray-600">City ID</label>
          <input
            name="cityId"
            defaultValue={cityId}
            placeholder="UUID"
            className="border rounded px-3 py-2 text-sm w-72"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-gray-600">Neighborhood ID (funnel)</label>
          <input
            name="neighborhoodId"
            defaultValue={neighborhoodId}
            placeholder="UUID"
            className="border rounded px-3 py-2 text-sm w-72"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-gray-600">Days</label>
          <select name="days" defaultValue={String(days)} className="border rounded px-3 py-2 text-sm">
            <option value="7">7 days</option>
            <option value="30">30 days</option>
            <option value="90">90 days</option>
          </select>
        </div>
        <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-blue-700">
          Apply
        </button>
      </form>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`?tab=${t.key}&cityId=${encodeURIComponent(cityId)}&neighborhoodId=${encodeURIComponent(neighborhoodId)}&days=${days}`}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
              tab === t.key
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {/* Tab: City KPI */}
      {tab === 'kpi' && (
        <section>
          <h2 className="text-lg font-semibold mb-4">City KPI — last {days} days</h2>
          {!cityId && <p className="text-gray-500 text-sm">Enter a City ID above and click Apply.</p>}
          {cityId && !kpiData && <p className="text-red-500 text-sm">Failed to load KPI data.</p>}
          {kpiData?.kpi && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Total Orders', value: kpiData.kpi.totalOrders.toLocaleString() },
                { label: 'Revenue (EGP)', value: kpiData.kpi.totalRevenueEgp.toFixed(0) },
                { label: 'Active Customers', value: kpiData.kpi.activeCustomers.toLocaleString() },
                { label: 'Active Merchants', value: kpiData.kpi.activeMerchants.toLocaleString() },
                { label: 'Avg Delivery (min)', value: kpiData.kpi.avgDeliveryMinutes.toFixed(0) },
                { label: 'Cancellation Rate', value: `${kpiData.kpi.cancellationRatePct}%` },
              ].map((card) => (
                <div key={card.label} className="bg-white border rounded-lg p-4 shadow-sm">
                  <p className="text-xs text-gray-500 mb-1">{card.label}</p>
                  <p className="text-xl font-bold text-gray-800">{card.value}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab: Retention */}
      {tab === 'retention' && (
        <section>
          <h2 className="text-lg font-semibold mb-4">Retention Cohorts</h2>
          {!cityId && <p className="text-gray-500 text-sm">Enter a City ID above and click Apply.</p>}
          {cityId && !retentionData && <p className="text-red-500 text-sm">Failed to load retention data.</p>}
          {retentionData?.cohorts && retentionData.cohorts.length > 0 && (
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-50 text-left">
                  <th className="border px-3 py-2">Cohort Month</th>
                  <th className="border px-3 py-2">Cohort Size</th>
                  <th className="border px-3 py-2">Week 1 %</th>
                  <th className="border px-3 py-2">Week 4 %</th>
                  <th className="border px-3 py-2">Week 8 %</th>
                </tr>
              </thead>
              <tbody>
                {retentionData.cohorts.map((c) => (
                  <tr key={c.cohortMonth} className="hover:bg-gray-50">
                    <td className="border px-3 py-2 font-mono">{c.cohortMonth}</td>
                    <td className="border px-3 py-2">{c.cohortSize.toLocaleString()}</td>
                    <td className="border px-3 py-2">{c.week1RetentionPct}%</td>
                    <td className="border px-3 py-2">{c.week4RetentionPct}%</td>
                    <td className="border px-3 py-2">{c.week8RetentionPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {retentionData?.cohorts?.length === 0 && (
            <p className="text-gray-400 text-sm">No retention data for this city yet.</p>
          )}
        </section>
      )}

      {/* Tab: Driver Payouts */}
      {tab === 'payouts' && (
        <section>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">Driver Payouts — last {days} days</h2>
            {csvDownloadUrl && (
              <a
                href={csvDownloadUrl}
                download
                className="bg-green-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-green-700"
              >
                ↓ Download CSV
              </a>
            )}
          </div>
          {!cityId && <p className="text-gray-500 text-sm">Enter a City ID above and click Apply.</p>}
          {cityId && !payoutsData && <p className="text-red-500 text-sm">Failed to load payout data.</p>}
          {payoutsData?.payouts && payoutsData.payouts.length > 0 && (
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-50 text-left">
                  <th className="border px-3 py-2">Phone</th>
                  <th className="border px-3 py-2">Orders</th>
                  <th className="border px-3 py-2">Earned (EGP)</th>
                  <th className="border px-3 py-2">Bonus (EGP)</th>
                  <th className="border px-3 py-2">Period</th>
                </tr>
              </thead>
              <tbody>
                {payoutsData.payouts.map((p) => (
                  <tr key={p.driverId} className="hover:bg-gray-50">
                    <td className="border px-3 py-2 font-mono">{p.driverName}</td>
                    <td className="border px-3 py-2">{p.totalOrders}</td>
                    <td className="border px-3 py-2">{p.totalEarnedEgp.toFixed(2)}</td>
                    <td className="border px-3 py-2">{p.bonusEgp.toFixed(2)}</td>
                    <td className="border px-3 py-2 text-xs text-gray-500">
                      {p.periodStart} → {p.periodEnd}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {payoutsData?.payouts?.length === 0 && (
            <p className="text-gray-400 text-sm">No payouts data for this period.</p>
          )}
        </section>
      )}

      {/* Tab: Neighborhood Funnel */}
      {tab === 'funnel' && (
        <section>
          <h2 className="text-lg font-semibold mb-4">Neighborhood Funnel</h2>
          {!neighborhoodId && (
            <p className="text-gray-500 text-sm">Enter a Neighborhood ID above and click Apply.</p>
          )}
          {neighborhoodId && !funnelData && (
            <p className="text-red-500 text-sm">Failed to load funnel data.</p>
          )}
          {funnelData?.funnel && (
            <div className="grid grid-cols-3 gap-4 max-w-lg">
              {[
                { label: 'Impressions', value: funnelData.funnel.impressions.toLocaleString() },
                { label: 'Orders', value: funnelData.funnel.orders.toLocaleString() },
                { label: 'Conversion Rate', value: `${funnelData.funnel.conversionRatePct}%` },
              ].map((card) => (
                <div key={card.label} className="bg-white border rounded-lg p-4 shadow-sm">
                  <p className="text-xs text-gray-500 mb-1">{card.label}</p>
                  <p className="text-xl font-bold text-gray-800">{card.value}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab: Merchant Reports تقارير المحلات */}
      {tab === 'merchants' && (
        <section>
          <h2 className="text-lg font-semibold mb-4">تقارير المحلات</h2>
          {!merchantsData && <p className="text-red-500 text-sm">تعذّر تحميل بيانات المحلات.</p>}
          {merchantsData?.merchants && merchantsData.merchants.length === 0 && (
            <p className="text-gray-400 text-sm">لا توجد محلات بعد.</p>
          )}
          {merchantsData?.merchants && merchantsData.merchants.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-100 text-gray-600 text-right">
                  <tr>
                    <th className="px-4 py-3">اسم المحل</th>
                    <th className="px-4 py-3">الحي</th>
                    <th className="px-4 py-3">اشتراك</th>
                    <th className="px-4 py-3">طلبات</th>
                    <th className="px-4 py-3">إيرادات (ج.م)</th>
                    <th className="px-4 py-3">متوسط الطلب</th>
                    <th className="px-4 py-3">إلغاء%</th>
                    <th className="px-4 py-3">منتجات (متاح/كل)</th>
                    <th className="px-4 py-3">رصيد</th>
                    <th className="px-4 py-3">حالة</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {merchantsData.merchants.map((m) => (
                    <tr key={m.merchantId} className="hover:bg-gray-50 text-right">
                      <td className="px-4 py-3 font-medium">{m.merchantName}</td>
                      <td className="px-4 py-3 text-gray-500">{m.neighborhoodName}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-800">{m.subscriptionTier}</span>
                      </td>
                      <td className="px-4 py-3">{m.totalOrders.toLocaleString('ar-EG')}</td>
                      <td className="px-4 py-3">{m.totalRevenueEgp.toLocaleString('ar-EG', { minimumFractionDigits: 2 })}</td>
                      <td className="px-4 py-3">{m.avgOrderValueEgp.toLocaleString('ar-EG', { minimumFractionDigits: 2 })}</td>
                      <td className="px-4 py-3">
                        <span className={m.cancellationRatePct > 20 ? 'text-red-600 font-semibold' : ''}>
                          {m.cancellationRatePct}%
                        </span>
                      </td>
                      <td className="px-4 py-3">{m.availableProducts}/{m.totalProducts}</td>
                      <td className="px-4 py-3">{m.walletBalanceEgp.toLocaleString('ar-EG', { minimumFractionDigits: 2 })}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs ${m.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                          {m.isActive ? 'نشط' : 'غير نشط'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Link href={`/merchants/${m.merchantId}`} className="text-blue-600 hover:underline text-xs">
                          تفاصيل
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Tab: Delivery Fee Settlement — Story 15-3 */}
      {tab === 'delivery-fees' && (
        <section>
          <h2 className="text-lg font-semibold mb-2">تسوية رسوم التوصيل</h2>
          <p className="text-sm text-gray-500 mb-4">
            رسوم التوصيل المحصّلة من العملاء والمستحقة للمحلات — مدفوعة ومعلّقة.
          </p>
          {!deliveryFeesData && <p className="text-red-500 text-sm">تعذّر تحميل بيانات التوصيل.</p>}
          {deliveryFeesData?.summary && deliveryFeesData.summary.length === 0 && (
            <p className="text-gray-400 text-sm">لا توجد بيانات توصيل بعد.</p>
          )}
          {deliveryFeesData?.summary && deliveryFeesData.summary.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-100 text-gray-600 text-right">
                  <tr>
                    <th className="px-4 py-3">المحل</th>
                    <th className="px-4 py-3">الحي</th>
                    <th className="px-4 py-3">نوع رسوم التوصيل</th>
                    <th className="px-4 py-3">القيمة</th>
                    <th className="px-4 py-3">طلبات بها رسوم</th>
                    <th className="px-4 py-3">إجمالي الرسوم (ج.م)</th>
                    <th className="px-4 py-3 text-yellow-700">معلّق (ج.م)</th>
                    <th className="px-4 py-3 text-green-700">مسوّى (ج.م)</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {deliveryFeesData.summary.map((row) => (
                    <tr key={row.merchantId} className="hover:bg-gray-50 text-right">
                      <td className="px-4 py-3 font-medium">{row.merchantName}</td>
                      <td className="px-4 py-3 text-gray-500">{row.neighborhoodName}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs ${row.deliveryFeeType === 'percent' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}`}>
                          {row.deliveryFeeType === 'percent' ? 'نسبة مئوية' : 'مبلغ ثابت'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {row.deliveryFeeType === 'percent' ? `${row.deliveryFeeValue}%` : `${row.deliveryFeeValue} ج.م`}
                      </td>
                      <td className="px-4 py-3">{row.totalOrdersWithFee.toLocaleString('ar-EG')}</td>
                      <td className="px-4 py-3">{row.totalDeliveryFeesEgp.toLocaleString('ar-EG', { minimumFractionDigits: 2 })}</td>
                      <td className="px-4 py-3 text-yellow-700 font-semibold">
                        {row.pendingSettlementEgp.toLocaleString('ar-EG', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-3 text-green-700">
                        {row.settledEgp.toLocaleString('ar-EG', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`?tab=delivery-fees&settleMerchantId=${row.merchantId}&cityId=${encodeURIComponent(cityId)}&neighborhoodId=${encodeURIComponent(neighborhoodId)}&days=${days}`}
                          className="text-blue-600 hover:underline text-xs"
                        >
                          تفاصيل
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-50 font-semibold text-right">
                  <tr>
                    <td colSpan={6} className="px-4 py-3 text-gray-600">الإجمالي</td>
                    <td className="px-4 py-3 text-yellow-700">
                      {deliveryFeesData.summary.reduce((s, r) => s + r.pendingSettlementEgp, 0).toLocaleString('ar-EG', { minimumFractionDigits: 2 })} ج.م
                    </td>
                    <td className="px-4 py-3 text-green-700">
                      {deliveryFeesData.summary.reduce((s, r) => s + r.settledEgp, 0).toLocaleString('ar-EG', { minimumFractionDigits: 2 })} ج.م
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Tab: OTP Stats — Story 15-4 */}
      {tab === 'otp-stats' && (
        <section>
          <h2 className="text-lg font-semibold mb-2">إحصائيات OTP — آخر {days} يوم</h2>
          <p className="text-sm text-gray-500 mb-4">
            إحصائيات التسليم عبر مزودي الرسائل القصيرة — Twilio (أساسي) و Vonage (احتياطي).
          </p>
          {!otpStatsData && <p className="text-red-500 text-sm">تعذّر تحميل إحصائيات OTP.</p>}
          {otpStatsData && (
            <>
              {/* Totals */}
              <div className="grid grid-cols-3 gap-4 mb-6">
                {[
                  { label: 'Twilio (أساسي)', value: otpStatsData.totals.primaryDelivered.toLocaleString('ar-EG'), color: 'text-green-700' },
                  { label: 'Vonage (احتياطي)', value: otpStatsData.totals.secondaryDelivered.toLocaleString('ar-EG'), color: 'text-yellow-700' },
                  { label: 'فشل', value: otpStatsData.totals.failed.toLocaleString('ar-EG'), color: 'text-red-600' },
                ].map((card) => (
                  <div key={card.label} className="bg-white border rounded-lg p-4 shadow-sm text-right">
                    <p className="text-xs text-gray-500 mb-1">{card.label}</p>
                    <p className={`text-xl font-bold ${card.color}`}>{card.value}</p>
                  </div>
                ))}
              </div>

              {/* Per-day table */}
              {otpStatsData.rows.length === 0 ? (
                <p className="text-gray-400 text-sm">لا توجد بيانات OTP بعد.</p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="min-w-full text-sm">
                    <thead className="bg-gray-100 text-gray-600 text-right">
                      <tr>
                        <th className="px-4 py-3">التاريخ</th>
                        <th className="px-4 py-3 text-green-700">Twilio ✓</th>
                        <th className="px-4 py-3 text-yellow-700">Vonage ✓</th>
                        <th className="px-4 py-3 text-red-600">فشل ✗</th>
                        <th className="px-4 py-3">متوسط الوقت (ms)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {otpStatsData.rows.map((row) => (
                        <tr key={row.date} className="hover:bg-gray-50 text-right">
                          <td className="px-4 py-3 font-mono text-gray-600">{row.date}</td>
                          <td className="px-4 py-3 text-green-700 font-medium">{row.primaryDelivered.toLocaleString('ar-EG')}</td>
                          <td className="px-4 py-3 text-yellow-700 font-medium">{row.secondaryDelivered.toLocaleString('ar-EG')}</td>
                          <td className={`px-4 py-3 font-medium ${row.failed > 0 ? 'text-red-600' : 'text-gray-400'}`}>
                            {row.failed.toLocaleString('ar-EG')}
                          </td>
                          <td className="px-4 py-3 text-gray-600">
                            {row.avgDurationMs !== null ? `${row.avgDurationMs.toLocaleString('ar-EG')} ms` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </main>
  )
}
