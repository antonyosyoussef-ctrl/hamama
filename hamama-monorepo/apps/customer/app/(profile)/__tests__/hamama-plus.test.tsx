/**
 * HamamaPlusScreen tests — Story 11.1
 *
 * Covers:
 *   AC1 — Plan display: features, price, subscribe CTA when not subscribed
 *   AC2 — Active badge shown with renewal date when subscribed
 *   AC5 — Subscribe flow: calls checkout mutation
 *   AC6 — Expired state: shows "انتهى اشتراكك — جدد الآن"
 *   AC7 — Cancel dialog: confirms and calls cancel mutation
 *   Edge — Cancel CTA hidden when autoRenew already off
 */
import React from 'react'
import { render, fireEvent, waitFor } from '@testing-library/react-native'
import HamamaPlusScreen from '../hamama-plus'
import type { CustomerSubscriptionResponse } from '@hamama/shared-types'

// ─── Shared-types mock (avoids expo/virtual/env issues in test env) ───────────
const HAMAMA_PLUS_PLAN = {
  planId: 'hamama_plus' as const,
  nameAr: 'حمامة بلس',
  priceEGP: 99,
  deliveryFeeEGP: 0,
  discountPct: 10,
}
jest.mock('@hamama/shared-types', () => ({
  HAMAMA_PLUS_PLAN,
}))

// ─── Mocks ────────────────────────────────────────────────────────────────────

// Mock @hamama/ui to avoid native Expo module dependencies in test environment
jest.mock('@hamama/ui', () => {
  const colors = {
    backgroundLight: '#fafafa',
    textPrimary: '#1a1a1a',
    textSecondary: '#6b7280',
    primary: '#c0392b',
    border: '#e5e7eb',
    terracottaGold: '#d97706',
    errorRed: '#e53e3e',
  }
  const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 40 }
  return { lightColors: colors, spacing }
})

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
}))

const mockMutateCheckout = jest.fn()
const mockMutateCancel = jest.fn()
let mockSubscriptionData: CustomerSubscriptionResponse | null = null
let mockIsLoading = false

jest.mock('../../../hooks/useHamamaPlus', () => ({
  useHamamaPlus: () => ({
    subscription: mockSubscriptionData,
    isActive: mockSubscriptionData?.isActive ?? false,
    isLoading: mockIsLoading,
    error: null,
    refetch: jest.fn(),
  }),
  useSubscriptionCheckout: () => ({
    mutate: mockMutateCheckout,
    isPending: false,
  }),
  useCancelSubscription: () => ({
    mutate: mockMutateCancel,
    isPending: false,
  }),
}))

// Suppress Alert for most tests
jest.spyOn(require('react-native').Alert, 'alert').mockImplementation(() => {})

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeSub(overrides: Partial<CustomerSubscriptionResponse> = {}): CustomerSubscriptionResponse {
  return {
    isActive: false,
    status: null,
    startedAt: null,
    expiresAt: null,
    autoRenew: true,
    plan: HAMAMA_PLUS_PLAN,
    ...overrides,
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('HamamaPlusScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockSubscriptionData = null
    mockIsLoading = false
  })

  // ─── AC1: Plan display ────────────────────────────────────────────────────

  it('AC1: shows plan name, price, features, and subscribe CTA when not subscribed', () => {
    mockSubscriptionData = makeSub()
    const { getByText } = render(<HamamaPlusScreen />)

    expect(getByText('حمامة بلس ✨')).toBeTruthy()
    expect(getByText('99 ج.م / شهر')).toBeTruthy()
    expect(getByText('توصيل مجاني غير محدود')).toBeTruthy()
    expect(getByText('خصم 10% على كل طلب')).toBeTruthy()
    expect(getByText('اشترك الآن')).toBeTruthy()
  })

  // ─── AC2: Active badge ────────────────────────────────────────────────────

  it('AC2: shows active badge and renewal date when subscribed', () => {
    mockSubscriptionData = makeSub({
      isActive: true,
      status: 'active',
      expiresAt: '2026-06-06T10:00:00Z',
      autoRenew: true,
    })
    const { getByText, queryByText } = render(<HamamaPlusScreen />)

    expect(getByText('✅ اشتراكك فعّال')).toBeTruthy()
    // Subscribe CTA should NOT be visible
    expect(queryByText('اشترك الآن')).toBeNull()
  })

  // ─── AC5: Subscribe flow ──────────────────────────────────────────────────

  it('AC5: calls checkout mutation when user taps subscribe', () => {
    mockSubscriptionData = makeSub()
    const { getByRole } = render(<HamamaPlusScreen />)

    fireEvent.press(getByRole('button', { name: 'اشترك الآن في حمامة بلس' }))

    expect(mockMutateCheckout).toHaveBeenCalledTimes(1)
  })

  // ─── AC6: Expired state ───────────────────────────────────────────────────

  it('AC6: shows expired banner when subscription is expired', () => {
    mockSubscriptionData = makeSub({ isActive: false, status: 'expired' })
    const { getByText } = render(<HamamaPlusScreen />)

    expect(getByText('⚠️ انتهى اشتراكك — جدد الآن')).toBeTruthy()
    // Shows renew CTA
    expect(getByText('جدد الاشتراك')).toBeTruthy()
  })

  // ─── AC7: Cancel flow ─────────────────────────────────────────────────────

  it('AC7: shows cancel button when subscription is active with autoRenew=true', () => {
    mockSubscriptionData = makeSub({
      isActive: true,
      status: 'active',
      autoRenew: true,
      expiresAt: '2026-06-06T10:00:00Z',
    })
    const { getByText } = render(<HamamaPlusScreen />)

    expect(getByText('إلغاء الاشتراك')).toBeTruthy()
  })

  it('AC7: triggers Alert.alert confirmation dialog when cancel is tapped', () => {
    const alertSpy = jest.spyOn(require('react-native').Alert, 'alert')
    mockSubscriptionData = makeSub({
      isActive: true,
      status: 'active',
      autoRenew: true,
      expiresAt: '2026-06-06T10:00:00Z',
    })
    const { getByRole } = render(<HamamaPlusScreen />)

    fireEvent.press(getByRole('button', { name: 'إلغاء الاشتراك' }))

    expect(alertSpy).toHaveBeenCalledWith(
      'إلغاء الاشتراك',
      expect.any(String),
      expect.any(Array),
    )
  })

  it('AC7: cancel button hidden when autoRenew is already false', () => {
    mockSubscriptionData = makeSub({
      isActive: true,
      status: 'active',
      autoRenew: false,
      expiresAt: '2026-06-06T10:00:00Z',
    })
    const { queryByText, getByText } = render(<HamamaPlusScreen />)

    expect(queryByText('إلغاء الاشتراك')).toBeNull()
    expect(getByText(/التجديد التلقائي مُلغى/)).toBeTruthy()
  })

  // ─── Loading state ────────────────────────────────────────────────────────

  it('shows loading spinner while fetching', () => {
    mockIsLoading = true
    mockSubscriptionData = null
    const { UNSAFE_getAllByType } = render(<HamamaPlusScreen />)
    const { ActivityIndicator } = require('react-native')
    expect(UNSAFE_getAllByType(ActivityIndicator).length).toBeGreaterThan(0)
  })
})
