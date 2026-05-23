/**
 * SubscriptionGate Tests — Story 8.4: 7-Day Trial Expiry Alert & Subscription Gate
 *
 * Covers:
 * - AC3: Paywall renders with headline for trial_expired
 * - AC3: Paywall renders with headline for subscription_expired
 * - AC4: Support link is present and calls Linking.openURL
 * - AC5: "تحديث" button calls onRefresh
 * - AC5: "تحديث" button is disabled while refreshing
 * - Tapping "اشترك دلوقتي" navigates to subscription screen
 */
import React from 'react'
import { render, fireEvent, waitFor } from '@testing-library/react-native'
import { Linking } from 'react-native'
import { SubscriptionGate } from '../components/SubscriptionGate'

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

jest.mock('@hamama/shared-types', () => ({
  SUBSCRIPTION_ROUTES: {
    upgrade: '/(home)/subscription',
    support: 'https://wa.me/201000000000',
  },
}))

jest.mock('@sentry/react-native', () => ({ captureException: jest.fn() }))

const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}))

jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true)
jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('SubscriptionGate', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true)
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
  })

  // ── AC3: Paywall display ──────────────────────────────────────────────────

  it('AC3: shows trial_expired headline and body', () => {
    const { getByText } = render(
      <SubscriptionGate
        gateReason="trial_expired"
        onRefresh={jest.fn()}
      />,
    )
    expect(getByText('انتهت التجربة المجانية')).toBeTruthy()
    expect(getByText(/اشترك دلوقتي/)).toBeTruthy()
  })

  it('AC3: shows subscription_expired headline', () => {
    const { getByText } = render(
      <SubscriptionGate
        gateReason="subscription_expired"
        onRefresh={jest.fn()}
      />,
    )
    expect(getByText('اشتراكك انتهى')).toBeTruthy()
  })

  it('AC3: subscribe CTA navigates to upgrade screen', () => {
    const { getByLabelText } = render(
      <SubscriptionGate
        gateReason="trial_expired"
        onRefresh={jest.fn()}
      />,
    )
    fireEvent.press(getByLabelText('اشترك دلوقتي'))
    expect(mockPush).toHaveBeenCalledWith('/(home)/subscription')
  })

  // ── AC4: Support link ─────────────────────────────────────────────────────

  it('AC4: tapping support link opens the configured support URL', async () => {
    const { getByLabelText } = render(
      <SubscriptionGate
        gateReason="trial_expired"
        onRefresh={jest.fn()}
      />,
    )
    fireEvent.press(getByLabelText('تواصل معنا للمساعدة'))
    await waitFor(() => {
      expect(Linking.openURL).toHaveBeenCalledWith('https://wa.me/201000000000')
    })
  })

  it('AC4: does not open URL when canOpenURL returns false', async () => {
    jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(false)
    const { getByLabelText } = render(
      <SubscriptionGate
        gateReason="trial_expired"
        onRefresh={jest.fn()}
      />,
    )
    fireEvent.press(getByLabelText('تواصل معنا للمساعدة'))
    await waitFor(() => {
      expect(Linking.openURL).not.toHaveBeenCalled()
    })
  })

  // ── AC5: Refresh / immediate lift ─────────────────────────────────────────

  it('AC5: tapping refresh calls onRefresh', () => {
    const onRefresh = jest.fn()
    const { getByLabelText } = render(
      <SubscriptionGate gateReason="trial_expired" onRefresh={onRefresh} />,
    )
    fireEvent.press(getByLabelText('تحديث حالة الاشتراك'))
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it('AC5: refresh button is disabled while refreshing=true', () => {
    const onRefresh = jest.fn()
    const { getByLabelText } = render(
      <SubscriptionGate gateReason="trial_expired" onRefresh={onRefresh} refreshing />,
    )
    const btn = getByLabelText('تحديث حالة الاشتراك')
    // Button disabled — pressing does not fire
    fireEvent.press(btn)
    expect(onRefresh).not.toHaveBeenCalled()
  })

  it('AC5: shows loading text while refreshing', () => {
    const { getByText } = render(
      <SubscriptionGate gateReason="trial_expired" onRefresh={jest.fn()} refreshing />,
    )
    expect(getByText('جاري التحديث...')).toBeTruthy()
  })
})
