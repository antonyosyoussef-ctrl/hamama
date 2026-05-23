import Link from 'next/link'

const adminSections = [
  {
    href: '/orders',
    title: 'مراقبة الطلبات',
    description: 'تابع الطلب التجريبي النشط وحرك حالته عند الحاجة.',
  },
  {
    href: '/merchants',
    title: 'طلبات المحلات',
    description: 'راجع طلبات التفعيل وتعديلات أرباح المحلات.',
  },
  {
    href: '/cities',
    title: 'المدن والأحياء',
    description: 'اختبر إعدادات المدن، الأحياء، وحالة الإطلاق.',
  },
  {
    href: '/bi',
    title: 'مؤشرات الإدارة',
    description: 'راجع KPIs والاحتفاظ ومدفوعات السائقين.',
  },
  {
    href: '/drivers',
    title: 'السائقون والمدفوعات',
    description: 'راجع السائقين وتجربة تعديلات المدفوعات اليدوية.',
  },
  {
    href: '/exports',
    title: 'تصدير البيانات',
    description: 'صدّر CSV للطلبات والمستخدمين والأرباح.',
  },
  {
    href: '/dark-stores',
    title: 'Dark Stores',
    description: 'اختبر إدارة المخازن المصغرة والمخزون.',
  },
  {
    href: '/corporate-accounts',
    title: 'حسابات الشركات',
    description: 'راجع حسابات B2B وأعضاء الشركات.',
  },
  {
    href: '/launch-readiness',
    title: 'جاهزية الإطلاق',
    description: 'راجع نقاط الجاهزية وأطلق الأحياء الجديدة.',
  },
]

export default function OrderMonitoringPage() {
  return (
    <main className="min-h-screen bg-gray-50 px-6 py-8" dir="rtl">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-950">لوحة إدارة حمامة</h1>
            <p className="mt-2 text-sm text-gray-500">
              نقطة البداية لاختبار التشغيل المحلي بالبيانات التجريبية.
            </p>
          </div>
          <div className="rounded-md border border-green-200 bg-green-50 px-4 py-2 text-sm font-medium text-green-700">
            Local demo ready
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {adminSections.map((section) => (
            <Link
              key={section.href}
              href={section.href}
              className="block rounded-lg border border-gray-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
            >
              <h2 className="text-base font-semibold text-gray-950">{section.title}</h2>
              <p className="mt-2 text-sm leading-6 text-gray-500">{section.description}</p>
            </Link>
          ))}
        </div>
      </div>
    </main>
  )
}
