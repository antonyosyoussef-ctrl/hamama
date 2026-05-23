/**
 * Admin Driver Challenges Page — Story 14-2: Driver Earnings Gamification
 *
 * Server Component showing all challenge definitions with:
 *   - isActive badge (active / inactive)
 *   - activeProgressCount: drivers currently working on this challenge
 *   - completedCount: total driver completions
 *   - Deactivate button (Server Action — sets isActive = false immediately)
 *
 * AC7: Admin can see all active challenge definitions and deactivate them.
 */
import type { AdminDriverChallengeRow } from '@hamama/shared-types'

const API_URL = process.env['BACKEND_INTERNAL_URL'] ?? 'http://localhost:3001'
const ADMIN_TOKEN = process.env['ADMIN_SERVICE_TOKEN'] ?? ''

async function fetchChallenges(): Promise<AdminDriverChallengeRow[]> {
  try {
    const res = await fetch(`${API_URL}/api/v1/admin/driver-challenges`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
      cache: 'no-store',
    })
    if (!res.ok) return []
    const json = (await res.json()) as { data: AdminDriverChallengeRow[] }
    return json.data ?? []
  } catch {
    return []
  }
}

async function deactivateChallenge(challengeId: string): Promise<void> {
  'use server'
  await fetch(
    `${API_URL}/api/v1/admin/driver-challenges/${encodeURIComponent(challengeId)}/deactivate`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${ADMIN_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    },
  )
}

const PERIOD_LABELS: Record<string, string> = {
  daily: 'يومي',
  weekly: 'أسبوعي',
}

const TYPE_LABELS: Record<string, string> = {
  delivery_count: 'عدد التوصيلات',
  rating_streak: 'سلسلة التقييمات',
  on_time_streak: 'التوصيل في الوقت',
}

export default async function DriverChallengesPage() {
  const challenges = await fetchChallenges()

  return (
    <main style={{ padding: '2rem', fontFamily: 'sans-serif', direction: 'rtl' }}>
      <h1 style={{ marginBottom: '1.5rem' }}>تحديات السائقين</h1>

      {challenges.length === 0 && (
        <p style={{ color: '#999' }}>لا توجد تحديات مسجّلة بعد.</p>
      )}

      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontSize: '14px',
        }}
      >
        <thead>
          <tr style={{ backgroundColor: '#f5f5f5', textAlign: 'right' }}>
            <th style={thStyle}>اسم التحدي</th>
            <th style={thStyle}>الفترة</th>
            <th style={thStyle}>النوع</th>
            <th style={thStyle}>الهدف</th>
            <th style={thStyle}>المكافأة (ج)</th>
            <th style={thStyle}>قيد التنفيذ</th>
            <th style={thStyle}>مكتملين</th>
            <th style={thStyle}>الحالة</th>
            <th style={thStyle}>إجراء</th>
          </tr>
        </thead>
        <tbody>
          {challenges.map((ch) => (
            <tr key={ch.id} style={{ borderBottom: '1px solid #eee' }}>
              <td style={tdStyle}>
                <span title={ch.descriptionAr}>{ch.titleAr}</span>
              </td>
              <td style={tdStyle}>{PERIOD_LABELS[ch.period] ?? ch.period}</td>
              <td style={tdStyle}>{TYPE_LABELS[ch.type] ?? ch.type}</td>
              <td style={tdStyle}>{ch.targetValue}</td>
              <td style={tdStyle}>{ch.bonusEgp.toFixed(2)}</td>
              <td style={tdStyle}>{ch.activeProgressCount}</td>
              <td style={tdStyle}>{ch.completedCount}</td>
              <td style={tdStyle}>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '2px 10px',
                    borderRadius: '12px',
                    fontSize: '12px',
                    backgroundColor: ch.isActive ? '#E8F5E9' : '#FFF3E0',
                    color: ch.isActive ? '#2E7D32' : '#E65100',
                    fontWeight: 600,
                  }}
                >
                  {ch.isActive ? 'نشط' : 'موقوف'}
                </span>
              </td>
              <td style={tdStyle}>
                {ch.isActive && (
                  <form action={deactivateChallenge.bind(null, ch.id)}>
                    <button
                      type="submit"
                      style={{
                        padding: '4px 12px',
                        backgroundColor: '#E53935',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '13px',
                      }}
                    >
                      إيقاف
                    </button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  )
}

const thStyle: React.CSSProperties = {
  padding: '10px 12px',
  fontWeight: 700,
  borderBottom: '2px solid #ddd',
}

const tdStyle: React.CSSProperties = {
  padding: '10px 12px',
  verticalAlign: 'middle',
}
