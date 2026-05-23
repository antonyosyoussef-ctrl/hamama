/**
 * TrialWarningBanner Tests — Story 8.4: 7-Day Trial Expiry Alert & Subscription Gate
 *
 * Covers:
 * - AC1: Yellow banner rendered when warningState='yellow'
 * - AC1: No banner when warningState='none'
 * - AC2: Red banner rendered when warningState='red'
 * - AC2: Once-per-day modal shown on first render with red state (AsyncStorage not set)
 * - AC2: Modal NOT shown when already shown today (AsyncStorage set)
 * - Tapping banner navigates to subscription screen
 * - Tapping "اشترك دلوقتي" in modal navigates to subscription screen
 * - Tapping "مش دلوقتي" dismisses the modal
 */
import React from 'react'
import { render, fireEvent, waitFor, act } from '@testing-library/react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { TrialWarningBanner } from '../components/TrialWarningBanner'

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#FDF6ED',
    text: '#2C1810',
    textSecondary: '#6B4C35',
    primary: '#C17D3C',
    border: '#E8D5B7',
    error: '#C0392B',
    card: '#ffffff',
    surface: '#FFF3E0',
    onPrimary: '#ffffff',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
}))

const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}))

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}))

const mockAsyncStorage = AsyncStorage as jest.Mocked<typeof AsyncStorage>

// ─── Helpers ──────────────────────────────────────────────────────────────────

function todayString(): string {
  return new Date().toISOString().slice(0, 10)
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('TrialWarningBanner', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockAsyncStorage.getItem.mockResolvedValue(null)
    mockAsyncStorage.setItem.mockResolvedValue(undefined)
  })

  // ── AC1: no banner when state is 'none' ──────────────────────────────────

  it('AC1: renders nothing when warningState=none', () => {
    const { queryByText } = render(
      <TrialWarningBanner warningState="none" daysRemaining={5} />,
    )
    expect(queryByText(/أيام/)).toBeNull()
    expect(queryByText(/يوم/)).toBeNull()
  })

  // ── AC1: yellow banner ────────────────────────────────────────────────────

  it('AC1: renders yellow banner when warningState=yellow and daysRemaining=3', () => {
    const { getByText } = render(
      <TrialWarningBanner warningState="yellow" daysRemaining={3} />,
    )
    expect(getByText(/باقي 3 أيام على التجربة المجانية/)).toBeTruthy()
  })

  it('AC1: renders yellow banner for 2 days', () => {
    const { getByText } = render(
      <TrialWarningBanner warningState="yellow" daysRemaining={2} />,
    )
    expect(getByText(/باقي 2 أيام على التجربة المجانية/)).toBeTruthy()
  })

  // ── AC2: red banner ───────────────────────────────────────────────────────

  it('AC2: renders red banner when warningState=red and daysRemaining=1', () => {
    const { getByText } = render(
      <TrialWarningBanner warningState="red" daysRemaining={1} />,
    )
    expect(getByText(/باقي يوم واحد على التجربة المجانية/)).toBeTruthy()
  })

  // ── AC2: once-per-day modal ───────────────────────────────────────────────

  it('AC2: shows red modal when AsyncStorage has no entry for today', async () => {
    mockAsyncStorage.getItem.mockResolvedValue(null)
    const { findByText } = render(
      <TrialWarningBanner warningState="red" daysRemaining={1} />,
    )
    expect(await findByText('تجربتك المجانية بتخلص!', { exact: false })).toBeTruthy()
  })

  it('AC2: modal writes today date to AsyncStorage', async () => {
    mockAsyncStorage.getItem.mockResolvedValue(null)
    const { findByText } = render(
      <TrialWarningBanner warningState="red" daysRemaining={1} />,
    )
    await findByText('تجربتك المجانية بتخلص!', { exact: false })
    expect(mockAsyncStorage.setItem).toHaveBeenCalledWith(
      '@hamama:trial_red_modal_last_shown',
      todayString(),
    )
  })

  it('AC2: does NOT show modal when already shown today', async () => {
    mockAsyncStorage.getItem.mockResolvedValue(todayString())
    const { queryByText } = render(
      <TrialWarningBanner warningState="red" daysRemaining={1} />,
    )
    // Give async check time to resolve
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50))
    })
    expect(queryByText('تجربتك المجانية بتخلص!', { exact: false })).toBeNull()
  })

  // ── Navigation ────────────────────────────────────────────────────────────

  it('tapping banner navigates to subscription screen', () => {
    const { getByRole } = render(
      <TrialWarningBanner warningState="yellow" daysRemaining={3} />,
    )
    fireEvent.press(getByRole('button', { name: /باقي 3 أيام/i }))
    expect(mockPush).toHaveBeenCalledWith('/(home)/subscription')
  })

  it('tapping "اشترك دلوقتي" in modal navigates to subscription screen', async () => {
    mockAsyncStorage.getItem.mockResolvedValue(null)
    const { findByLabelText } = render(
      <TrialWarningBanner warningState="red" daysRemaining={1} />,
    )
    const btn = await findByLabelText('اشترك دلوقتي')
    fireEvent.press(btn)
    expect(mockPush).toHaveBeenCalledWith('/(home)/subscription')
  })

  it('tapping "مش دلوقتي" dismisses the modal', async () => {
    mockAsyncStorage.getItem.mockResolvedValue(null)
    const { findByLabelText, queryByText } = render(
      <TrialWarningBanner warningState="red" daysRemaining={1} />,
    )
    const dismissBtn = await findByLabelText('مش دلوقتي')
    fireEvent.press(dismissBtn)
    await waitFor(() => {
      expect(queryByText('تجربتك المجانية بتخلص!', { exact: false })).toBeNull()
    })
  })
})
