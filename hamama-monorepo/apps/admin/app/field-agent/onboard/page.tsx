'use client'

/**
 * Field Agent Merchant Onboarding Wizard — Story 5.1
 *
 * 3-step wizard for field agents to register a new merchant on-site:
 *   Step 1: Shop name + merchant phone
 *   Step 2: Category selector + GPS capture + neighborhood selection
 *   Step 3: Product list (add/remove, min 1) + submit
 *
 * AC4, AC5, AC6
 * Review fix F1: neighborhoodId from dropdown (not hardcoded)
 * Review fix F2: class-validator error arrays displayed correctly
 */

import { useState, useEffect } from 'react'

// ─── Types ─────────────────────────────────────────────────────────────────────

type MerchantCategory = 'groceries' | 'bakery' | 'dairy' | 'vegetables' | 'pharmacy' | 'other'

interface ProductEntry {
  name: string
  price: string
}

interface Neighborhood {
  id: string
  displayNameAr: string
}

interface FormState {
  shopName: string
  phone: string
  category: MerchantCategory | ''
  lat: number | null
  lng: number | null
  neighborhoodId: string
  products: ProductEntry[]
}

// ─── Constants ─────────────────────────────────────────────────────────────────

const CATEGORIES: { value: MerchantCategory; label: string }[] = [
  { value: 'groceries', label: 'بقالة' },
  { value: 'bakery', label: 'مخبز' },
  { value: 'dairy', label: 'ألبان' },
  { value: 'vegetables', label: 'خضار وفاكهة' },
  { value: 'pharmacy', label: 'صيدلية' },
  { value: 'other', label: 'أخرى' },
]

const EGYPTIAN_PHONE_RE = /^01[0125]\d{8}$/

const BACKEND_URL =
  typeof window !== 'undefined'
    ? (process.env['NEXT_PUBLIC_BACKEND_URL'] ?? 'http://localhost:3001')
    : 'http://localhost:3001'

// ─── Wizard Component ──────────────────────────────────────────────────────────

export default function FieldAgentOnboardPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [form, setForm] = useState<FormState>({
    shopName: '',
    phone: '',
    category: '',
    lat: null,
    lng: null,
    neighborhoodId: '',
    products: [{ name: '', price: '' }],
  })

  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([])
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'captured' | 'error'>('idle')
  const [gpsError, setGpsError] = useState('')
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [submitError, setSubmitError] = useState('')
  const [successData, setSuccessData] = useState<{ merchantId: string; shopName: string } | null>(null)
  const [step1Error, setStep1Error] = useState('')
  const [step2Error, setStep2Error] = useState('')
  const [step3Error, setStep3Error] = useState('')

  // Fetch neighborhoods list on mount (review fix F1)
  useEffect(() => {
    const token = (window as unknown as { __fieldAgentToken?: string }).__fieldAgentToken ?? ''
    fetch(`${BACKEND_URL}/api/v1/field-agent/neighborhoods`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => r.json())
      .then((j: { data: Neighborhood[] }) => setNeighborhoods(j.data ?? []))
      .catch(() => { /* non-blocking — agent can still select manually if list fails */ })
  }, [])

  // ─── Step 1 Validation ──────────────────────────────────────────────────────

  function validateStep1(): boolean {
    if (!form.shopName.trim()) {
      setStep1Error('اسم المحل مطلوب')
      return false
    }
    if (!EGYPTIAN_PHONE_RE.test(form.phone)) {
      setStep1Error('رقم الموبايل غير صحيح — يجب أن يبدأ بـ 010 أو 011 أو 012 أو 015')
      return false
    }
    setStep1Error('')
    return true
  }

  // ─── Step 2 Validation ──────────────────────────────────────────────────────

  function validateStep2(): boolean {
    if (!form.category) {
      setStep2Error('اختر نوع النشاط')
      return false
    }
    if (form.lat === null || form.lng === null) {
      setStep2Error('حدد موقع المحل أولاً')
      return false
    }    if (!form.neighborhoodId) {
      setStep2Error('اختر الحي أو المنطقة')
      return false
    }    setStep2Error('')
    return true
  }

  // ─── GPS Capture ────────────────────────────────────────────────────────────

  function captureGps() {
    if (!navigator.geolocation) {
      setGpsError('المتصفح لا يدعم خاصية تحديد الموقع')
      setGpsStatus('error')
      return
    }
    setGpsStatus('loading')
    setGpsError('')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({ ...prev, lat: pos.coords.latitude, lng: pos.coords.longitude }))
        setGpsStatus('captured')
      },
      () => {
        setGpsError('تعذر تحديد الموقع — تأكد من تفعيل GPS')
        setGpsStatus('error')
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  // ─── Product Handlers ───────────────────────────────────────────────────────

  function addProduct() {
    setForm((prev) => ({ ...prev, products: [...prev.products, { name: '', price: '' }] }))
  }

  function removeProduct(index: number) {
    setForm((prev) => ({
      ...prev,
      products: prev.products.filter((_, i) => i !== index),
    }))
  }

  function updateProduct(index: number, field: keyof ProductEntry, value: string) {
    setForm((prev) => {
      const products = [...prev.products]
      products[index] = { ...products[index], [field]: value }
      return { ...prev, products }
    })
  }

  // ─── Step 3 Validation ──────────────────────────────────────────────────────

  function validateStep3(): boolean {
    if (form.products.length === 0) {
      setStep3Error('أضف منتجاً واحداً على الأقل')
      return false
    }
    for (let i = 0; i < form.products.length; i++) {
      const p = form.products[i]
      if (!p.name.trim()) {
        setStep3Error(`اسم المنتج رقم ${i + 1} مطلوب`)
        return false
      }
      const price = parseFloat(p.price)
      if (isNaN(price) || price <= 0) {
        setStep3Error(`سعر المنتج رقم ${i + 1} غير صحيح`)
        return false
      }
    }
    setStep3Error('')
    return true
  }

  // ─── Submit ─────────────────────────────────────────────────────────────────

  async function handleSubmit() {
    if (!validateStep3()) return

    setSubmitStatus('loading')
    setSubmitError('')

    const payload = {
      shopName: form.shopName.trim(),
      phone: form.phone.trim(),
      category: form.category,
      lat: form.lat,
      lng: form.lng,
      neighborhoodId: form.neighborhoodId,
      products: form.products.map((p) => ({
        name: p.name.trim(),
        price: parseFloat(p.price),
        category: form.category,
        photoUrl: null,
      })),
    }

    try {
      // Field agent token is obtained from the browser session (Firebase Auth)
      // For the admin app context the token is passed via Authorization header.
      const token = (window as unknown as { __fieldAgentToken?: string }).__fieldAgentToken ?? ''
      const res = await fetch(`${BACKEND_URL}/api/v1/field-agent/merchants/onboard`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      })

      if (res.status === 201) {
        const json = (await res.json()) as { data: { merchantId: string } }
        setSuccessData({ merchantId: json.data.merchantId, shopName: form.shopName })
        setSubmitStatus('success')
        return
      }

      const errJson = (await res.json()) as { message?: string | string[] }
      if (res.status === 409) {
        setSubmitError('رقم التليفون مسجل بالفعل — تحقق من البيانات')
      } else {
        // class-validator may return string[] — join for display (review fix F2)
        const errMsg = Array.isArray(errJson.message)
          ? errJson.message.join(' • ')
          : (errJson.message ?? 'حدث خطأ غير متوقع')
        setSubmitError(errMsg)
      }
      setSubmitStatus('error')
    } catch {
      setSubmitError('فشل الاتصال بالخادم — تحقق من الإنترنت')
      setSubmitStatus('error')
    }
  }

  // ─── Success Screen ─────────────────────────────────────────────────────────

  if (submitStatus === 'success' && successData) {
    return (
      <main className="min-h-screen bg-gray-50 flex items-center justify-center p-6" dir="rtl">
        <div className="bg-white rounded-2xl shadow p-8 max-w-md w-full text-center">
          <div className="text-5xl mb-4">✅</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">تم تسجيل المحل بنجاح</h1>
          <p className="text-gray-600 mb-1">في انتظار موافقة الإدارة</p>
          <p className="text-green-700 font-semibold text-lg mt-3">{successData.shopName}</p>
          <button
            onClick={() => {
              setForm({ shopName: '', phone: '', category: '', lat: null, lng: null, neighborhoodId: '', products: [{ name: '', price: '' }] })
              setStep(1)
              setGpsStatus('idle')
              setSubmitStatus('idle')
              setSuccessData(null)
            }}
            className="mt-6 w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 rounded-xl transition-colors"
          >
            تسجيل محل جديد
          </button>
        </div>
      </main>
    )
  }

  // ─── Wizard ─────────────────────────────────────────────────────────────────

  return (
    <main className="min-h-screen bg-gray-50 p-4 md:p-8" dir="rtl">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">تسجيل محل جديد</h1>
          <p className="text-gray-500 text-sm mt-1">الخطوة {step} من 3</p>
        </div>

        {/* Step indicators */}
        <div className="flex gap-2 mb-8">
          {([1, 2, 3] as const).map((s) => (
            <div
              key={s}
              className={`flex-1 h-2 rounded-full transition-colors ${
                s <= step ? 'bg-green-500' : 'bg-gray-200'
              }`}
            />
          ))}
        </div>

        <div className="bg-white rounded-2xl shadow p-6">
          {/* ── Step 1: Shop name + Phone ─────────────────────────────────── */}
          {step === 1 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-gray-800">بيانات المحل</h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">اسم المحل</label>
                <input
                  type="text"
                  placeholder="اسم المحل"
                  value={form.shopName}
                  onChange={(e) => setForm((p) => ({ ...p, shopName: e.target.value }))}
                  className="w-full border border-gray-300 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500 placeholder-gray-400"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">رقم موبايل المحل</label>
                <input
                  type="tel"
                  placeholder="01012345678"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value.trim() }))}
                  maxLength={11}
                  className="w-full border border-gray-300 rounded-xl px-4 py-3 text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500 placeholder-gray-400"
                  dir="ltr"
                />
              </div>

              {step1Error && (
                <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{step1Error}</p>
              )}

              <button
                onClick={() => { if (validateStep1()) setStep(2) }}
                className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 rounded-xl transition-colors"
              >
                التالي
              </button>
            </div>
          )}

          {/* ── Step 2: Category + GPS ────────────────────────────────────── */}
          {step === 2 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-gray-800">نوع النشاط والموقع</h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">نوع النشاط</label>
                <div className="grid grid-cols-2 gap-2">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, category: cat.value }))}
                      className={`py-3 px-4 rounded-xl border-2 text-sm font-medium transition-colors ${
                        form.category === cat.value
                          ? 'border-green-500 bg-green-50 text-green-800'
                          : 'border-gray-200 text-gray-700 hover:border-gray-300'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">موقع المحل</label>
                <button
                  type="button"
                  onClick={captureGps}
                  disabled={gpsStatus === 'loading'}
                  className={`w-full py-3 rounded-xl font-semibold transition-colors ${
                    gpsStatus === 'captured'
                      ? 'bg-green-100 text-green-800 border-2 border-green-400'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  } disabled:opacity-50`}
                >
                  {gpsStatus === 'loading'
                    ? 'جاري تحديد الموقع...'
                    : gpsStatus === 'captured'
                      ? '✅ تم تحديد الموقع'
                      : 'حدد موقع المحل'}
                </button>
                {gpsStatus === 'error' && (
                  <p className="text-red-600 text-sm mt-2 bg-red-50 rounded-lg px-3 py-2">{gpsError}</p>
                )}
                {gpsStatus === 'captured' && form.lat !== null && form.lng !== null && (
                  <p className="text-gray-500 text-xs mt-1 text-center">
                    {form.lat.toFixed(5)}, {form.lng.toFixed(5)}
                  </p>
                )}
              </div>

              {/* Neighborhood selector — review fix F1 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">الحي / المنطقة</label>
                <select
                  value={form.neighborhoodId}
                  onChange={(e) => setForm((p) => ({ ...p, neighborhoodId: e.target.value }))}
                  className="w-full border border-gray-300 rounded-xl px-4 py-3 text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="">-- اختر الحي --</option>
                  {neighborhoods.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.displayNameAr}
                    </option>
                  ))}
                </select>
              </div>

              {step2Error && (
                <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{step2Error}</p>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setStep(1)}
                  className="flex-1 border border-gray-300 text-gray-700 font-semibold py-3 rounded-xl hover:bg-gray-50 transition-colors"
                >
                  السابق
                </button>
                <button
                  onClick={() => { if (validateStep2()) setStep(3) }}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-3 rounded-xl transition-colors"
                >
                  التالي
                </button>
              </div>
            </div>
          )}

          {/* ── Step 3: Products + Submit ─────────────────────────────────── */}
          {step === 3 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-gray-800">المنتجات</h2>

              <div className="space-y-3">
                {form.products.map((product, index) => (
                  <div key={index} className="border border-gray-200 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-600">منتج {index + 1}</span>
                      {form.products.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeProduct(index)}
                          className="text-red-500 hover:text-red-700 text-sm"
                        >
                          حذف
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="اسم المنتج"
                      value={product.name}
                      onChange={(e) => updateProduct(index, 'name', e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 placeholder-gray-400"
                    />
                    <input
                      type="number"
                      placeholder="السعر (جنيه)"
                      value={product.price}
                      onChange={(e) => updateProduct(index, 'price', e.target.value)}
                      min="0.01"
                      step="0.01"
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 placeholder-gray-400"
                      dir="ltr"
                    />
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addProduct}
                className="w-full border-2 border-dashed border-gray-300 text-gray-600 py-3 rounded-xl hover:border-green-400 hover:text-green-700 transition-colors text-sm font-medium"
              >
                + إضافة منتج
              </button>

              {step3Error && (
                <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{step3Error}</p>
              )}

              {submitError && (
                <p className="text-red-600 text-sm bg-red-50 rounded-lg px-3 py-2">{submitError}</p>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setStep(2)}
                  disabled={submitStatus === 'loading'}
                  className="flex-1 border border-gray-300 text-gray-700 font-semibold py-3 rounded-xl hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  السابق
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={submitStatus === 'loading'}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-50"
                >
                  {submitStatus === 'loading' ? 'جاري الإرسال...' : 'إرسال وتسجيل'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
