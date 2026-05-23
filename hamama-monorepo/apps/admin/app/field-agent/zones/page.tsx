'use client'

/**
 * Field Agent Zone Management — Story 9.6
 *
 * Admin view to manage field agent neighborhood assignments.
 * Shows all field agents with a multi-select zone editor per agent.
 *
 * AC1, AC2, AC4
 */

import { useState, useEffect, useCallback } from 'react'

// ─── Types ─────────────────────────────────────────────────────────────────────

interface NeighborhoodOption {
  id: string
  displayNameAr: string
}

interface FieldAgentRow {
  id: string
  phone: string
  assignedNeighborhoodIds: string[]
}

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

// ─── Constants ─────────────────────────────────────────────────────────────────

const BACKEND_URL =
  typeof window !== 'undefined'
    ? (process.env['NEXT_PUBLIC_BACKEND_URL'] ?? 'http://localhost:3001')
    : 'http://localhost:3001'

function getToken(): string {
  return (window as unknown as { __adminToken?: string }).__adminToken ?? ''
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BACKEND_URL}/api/v1${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
      ...(init?.headers ?? {}),
    },
  })
  if (!res.ok) {
    const err = (await res.json()) as { message?: string }
    throw new Error(err.message ?? `HTTP ${res.status}`)
  }
  return (await res.json()) as T
}

// ─── Zone Assignment Editor ────────────────────────────────────────────────────

function ZoneEditor({
  agent,
  neighborhoods,
  onSaved,
}: {
  agent: FieldAgentRow
  neighborhoods: NeighborhoodOption[]
  onSaved: (agentId: string, newIds: string[]) => void
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set(agent.assignedNeighborhoodIds))
  const [status, setStatus] = useState<SaveStatus>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    setStatus('idle')
  }

  async function handleSave() {
    setStatus('saving')
    setErrorMsg('')
    try {
      await apiFetch(`/admin/field-agents/${agent.id}/zones`, {
        method: 'PUT',
        body: JSON.stringify({ neighborhoodIds: Array.from(selected) }),
      })
      setStatus('saved')
      onSaved(agent.id, Array.from(selected))
    } catch (e) {
      setErrorMsg((e as Error).message)
      setStatus('error')
    }
  }

  const isDirty =
    JSON.stringify(Array.from(selected).sort()) !==
    JSON.stringify([...agent.assignedNeighborhoodIds].sort())

  return (
    <div className="border border-gray-200 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="font-semibold text-gray-800 text-sm" dir="ltr">{agent.phone}</p>
          <p className="text-xs text-gray-500">{selected.size} منطقة محددة</p>
        </div>
        {isDirty && (
          <button
            onClick={handleSave}
            disabled={status === 'saving'}
            className="bg-green-600 hover:bg-green-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
          >
            {status === 'saving' ? 'جاري الحفظ...' : 'حفظ'}
          </button>
        )}
        {status === 'saved' && !isDirty && (
          <span className="text-green-600 text-sm font-medium">✓ تم الحفظ</span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {neighborhoods.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => toggle(n.id)}
            className={`py-2 px-3 rounded-lg border text-sm text-right transition-colors ${
              selected.has(n.id)
                ? 'border-green-500 bg-green-50 text-green-800 font-medium'
                : 'border-gray-200 text-gray-600 hover:border-gray-300'
            }`}
          >
            {n.displayNameAr}
          </button>
        ))}
      </div>

      {status === 'error' && (
        <p className="text-red-600 text-xs mt-2 bg-red-50 rounded px-2 py-1">{errorMsg}</p>
      )}
    </div>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function FieldAgentZonesPage() {
  const [agents, setAgents] = useState<FieldAgentRow[]>([])
  const [neighborhoods, setNeighborhoods] = useState<NeighborhoodOption[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [coverageAgentId, setCoverageAgentId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [agentsRes, nbRes] = await Promise.all([
        apiFetch<{ data: FieldAgentRow[] }>('/admin/field-agents'),
        apiFetch<{ data: NeighborhoodOption[] }>('/neighborhoods'),
      ])
      setAgents(agentsRes.data)
      setNeighborhoods(nbRes.data)
    } catch (e) {
      setLoadError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  function handleSaved(agentId: string, newIds: string[]) {
    setAgents((prev) =>
      prev.map((a) => (a.id === agentId ? { ...a, assignedNeighborhoodIds: newIds } : a)),
    )
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-gray-50 flex items-center justify-center" dir="rtl">
        <p className="text-gray-500">جاري التحميل...</p>
      </main>
    )
  }

  if (loadError) {
    return (
      <main className="min-h-screen bg-gray-50 flex items-center justify-center p-6" dir="rtl">
        <div className="bg-white rounded-xl shadow p-6 text-center max-w-sm">
          <p className="text-red-600 mb-4">{loadError}</p>
          <button
            onClick={() => void load()}
            className="bg-gray-800 text-white px-4 py-2 rounded-lg text-sm"
          >
            إعادة المحاولة
          </button>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-gray-50 p-4 md:p-8" dir="rtl">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">إدارة مناطق المندوبين</h1>
            <p className="text-gray-500 text-sm mt-1">{agents.length} مندوب ميداني</p>
          </div>
          <a
            href="/field-agent/coverage"
            className="text-sm text-blue-600 hover:underline"
          >
            عرض تغطية المناطق
          </a>
        </div>

        {agents.length === 0 ? (
          <div className="bg-white rounded-xl shadow p-8 text-center text-gray-500">
            لا يوجد مندوبون ميدانيون حتى الآن
          </div>
        ) : (
          <div className="space-y-4">
            {agents.map((agent) => (
              <ZoneEditor
                key={agent.id}
                agent={agent}
                neighborhoods={neighborhoods}
                onSaved={handleSaved}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
