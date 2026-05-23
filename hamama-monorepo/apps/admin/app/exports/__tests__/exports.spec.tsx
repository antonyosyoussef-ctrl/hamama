/**
 * Admin Exports Page Tests — Story 9.4: Platform Data CSV Export
 *
 * UI unit tests for apps/admin/app/exports/page.tsx.
 *
 * Dependencies (not yet installed in this app):
 *   @testing-library/react, @testing-library/user-event, jest
 *
 * Run after: pnpm add -D jest @testing-library/react @testing-library/user-event jest-environment-jsdom
 *
 * Covers:
 *   - Export type selector renders all three types
 *   - Date range inputs trigger async-warning when >90 days
 *   - Submit button is disabled while loading
 *   - Success message shown after sync download
 *   - Async job info shown for large date ranges
 *   - Error message shown on API failure
 */

import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ExportsPage from '../page'

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockFetch = jest.fn()
global.fetch = mockFetch

// Mock URL.createObjectURL for CSV download trigger
global.URL.createObjectURL = jest.fn(() => 'blob:mock')
global.URL.revokeObjectURL = jest.fn()

// Spy on document.createElement to intercept anchor download
const originalCreateElement = document.createElement.bind(document)
const mockAnchorClick = jest.fn()

beforeEach(() => {
  jest.clearAllMocks()
  jest
    .spyOn(document, 'createElement')
    .mockImplementation((tag: string, ...args: unknown[]) => {
      if (tag === 'a') {
        const el = originalCreateElement('a') as HTMLAnchorElement
        el.click = mockAnchorClick
        return el
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (originalCreateElement as any)(tag, ...args)
    })
})

afterEach(() => {
  jest.restoreAllMocks()
})

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('ExportsPage', () => {
  it('renders all three export type buttons', () => {
    render(<ExportsPage />)

    expect(screen.getByText('الطلبات')).toBeInTheDocument()
    expect(screen.getByText('المستخدمون')).toBeInTheDocument()
    expect(screen.getByText('الأرباح')).toBeInTheDocument()
  })

  it('renders date range inputs and neighborhood filter', () => {
    render(<ExportsPage />)

    expect(screen.getByText('نطاق التاريخ')).toBeInTheDocument()
    expect(screen.getByText('فلترة حسب الحي', { exact: false })).toBeInTheDocument()
  })

  it('shows async warning when date range is >90 days', async () => {
    render(<ExportsPage />)

    const inputs = document.querySelectorAll('input[type="date"]')
    const fromInput = inputs[0]!
    const toInput = inputs[1]!

    fireEvent.change(fromInput, { target: { value: '2025-01-01' } })
    fireEvent.change(toInput, { target: { value: '2026-04-01' } })

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'التصدير قد يستغرق دقيقة',
      )
    })
  })

  it('does NOT show async warning for ranges ≤90 days', async () => {
    render(<ExportsPage />)

    const inputs = document.querySelectorAll('input[type="date"]')
    const fromInput = inputs[0]!
    const toInput = inputs[1]!

    fireEvent.change(fromInput, { target: { value: '2026-01-01' } })
    fireEvent.change(toInput, { target: { value: '2026-03-01' } })

    expect(
      screen.queryByText('التصدير قد يستغرق دقيقة'),
    ).not.toBeInTheDocument()
  })

  it('shows validation error when export is triggered without dates', async () => {
    render(<ExportsPage />)

    await userEvent.click(screen.getByRole('button', { name: 'تصدير CSV' }))

    await waitFor(() => {
      expect(
        screen.getByText('يرجى تحديد نطاق التاريخ'),
      ).toBeInTheDocument()
    })
  })

  it('shows validation error when dateFrom is after dateTo', async () => {
    render(<ExportsPage />)

    const inputs = document.querySelectorAll('input[type="date"]')
    fireEvent.change(inputs[0]!, { target: { value: '2026-04-01' } })
    fireEvent.change(inputs[1]!, { target: { value: '2026-01-01' } })

    await userEvent.click(screen.getByRole('button', { name: 'تصدير CSV' }))

    await waitFor(() => {
      expect(
        screen.getByText('تاريخ البداية يجب أن يكون قبل تاريخ النهاية'),
      ).toBeInTheDocument()
    })
  })

  it('triggers CSV download on successful sync export', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        async: false,
        csv: '\uFEFFرقم الطلب,الحالة\r\norder-1,delivered',
        filename: 'hamama_export_orders_2026-01-01_2026-03-01.csv',
      }),
    })

    render(<ExportsPage />)

    const inputs = document.querySelectorAll('input[type="date"]')
    fireEvent.change(inputs[0]!, { target: { value: '2026-01-01' } })
    fireEvent.change(inputs[1]!, { target: { value: '2026-03-01' } })

    await userEvent.click(screen.getByRole('button', { name: 'تصدير CSV' }))

    await waitFor(() => {
      expect(mockAnchorClick).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('status')).toHaveTextContent('تم التصدير بنجاح')
    })
  })

  it('shows async job info for large date ranges', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        async: true,
        jobId: 'job-abc-123',
        message: 'التصدير قد يستغرق دقيقة، سيتم إشعارك عند الاكتمال',
      }),
    })

    render(<ExportsPage />)

    const inputs = document.querySelectorAll('input[type="date"]')
    fireEvent.change(inputs[0]!, { target: { value: '2025-01-01' } })
    fireEvent.change(inputs[1]!, { target: { value: '2026-04-01' } })

    await userEvent.click(screen.getByRole('button', { name: 'تصدير CSV' }))

    await waitFor(() => {
      const status = screen.getByRole('status')
      expect(status).toHaveTextContent('التصدير قد يستغرق دقيقة')
      expect(status).toHaveTextContent('job-abc-123')
    })
  })

  it('shows error message when API returns non-OK response', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ message: 'غير مصرح' }),
    })

    render(<ExportsPage />)

    const inputs = document.querySelectorAll('input[type="date"]')
    fireEvent.change(inputs[0]!, { target: { value: '2026-01-01' } })
    fireEvent.change(inputs[1]!, { target: { value: '2026-03-01' } })

    await userEvent.click(screen.getByRole('button', { name: 'تصدير CSV' }))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('غير مصرح')
    })
  })

  it('disables button while loading', async () => {
    let resolveFetch!: (v: unknown) => void
    mockFetch.mockReturnValueOnce(
      new Promise((res) => {
        resolveFetch = res
      }),
    )

    render(<ExportsPage />)

    const inputs = document.querySelectorAll('input[type="date"]')
    fireEvent.change(inputs[0]!, { target: { value: '2026-01-01' } })
    fireEvent.change(inputs[1]!, { target: { value: '2026-03-01' } })

    await userEvent.click(screen.getByRole('button', { name: 'تصدير CSV' }))

    expect(screen.getByRole('button', { name: 'جارٍ التصدير…' })).toBeDisabled()

    // Resolve to avoid dangling promise
    resolveFetch({ ok: false, json: async () => ({}) })
  })
})
