import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Hamama Admin',
  description: 'Hamama delivery platform — admin dashboard',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="bg-gray-50 text-gray-900">{children}</body>
    </html>
  )
}
