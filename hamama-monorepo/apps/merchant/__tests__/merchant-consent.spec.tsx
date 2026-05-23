/**
 * MerchantConsentScreen Tests — Deferred from Story 2.6
 *
 * Covers:
 * - Screen renders PDPL content and consent button (AC: no pre-ticked checkbox)
 * - Tapping consent button calls recordConsent then routes to home (active merchant)
 * - Tapping consent button calls recordConsent then routes to pending-approval (inactive merchant)
 * - Error handling: shows alert on API failure
 * - Privacy policy link is rendered and tappable
 * - Consent button has correct Arabic accessibilityLabel
 */
import React from 'react'
import { render, fireEvent, waitFor } from '@testing-library/react-native'
import MerchantConsentScreen from '../app/(consent)/consent'

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockReplace = jest.fn()

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}))

jest.mock('firebase/auth', () => ({
  getAuth: () => ({
    currentUser: { getIdToken: jest.fn().mockResolvedValue('mock-id-token') },
  }),
}))

const mockRecordConsent = jest.fn()
jest.mock('@hamama/api-client', () => ({
  recordConsent: (...args: unknown[]) => mockRecordConsent(...args),
}))

const mockGetMerchantStatus = jest.fn()
jest.mock('../lib/orders-api', () => ({
  getMerchantStatus: (...args: unknown[]) => mockGetMerchantStatus(...args),
}))

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#FDF6ED',
    textPrimary: '#2C1810',
    textSecondary: '#6B4C35',
    primary: '#C17D3C',
    border: '#E8D5B7',
    onPrimary: '#ffffff',
  },
  spacing: { xs: 4, sm: 8, md: 12, lg: 20, xl: 28, xxl: 40 },
}))

jest.mock('react-native/Libraries/Linking/Linking', () => ({
  openURL: jest.fn().mockResolvedValue(undefined),
}))

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('MerchantConsentScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockRecordConsent.mockResolvedValue({ recorded: true })
    mockGetMerchantStatus.mockResolvedValue({ isActive: true, consentGiven: false })
  })

  it('renders PDPL title and consent button', () => {
    const { getByText, getByTestId } = render(<MerchantConsentScreen />)

    expect(getByText('بياناتك — وازعة عليك')).toBeTruthy()
    expect(getByTestId('consent-button')).toBeTruthy()
    expect(getByText('أوافق وأكمل التسجيل')).toBeTruthy()
  })

  it('renders merchant-specific data items', () => {
    const { getByText } = render(<MerchantConsentScreen />)

    expect(getByText('بيانات المحل')).toBeTruthy()
    expect(getByText('الأوردرات')).toBeTruthy()
    expect(getByText('بيانات المدفوعات')).toBeTruthy()
  })

  it('renders privacy policy link', () => {
    const { getByText } = render(<MerchantConsentScreen />)

    expect(getByText('اقرأ سياسة الخصوصية الكاملة ←')).toBeTruthy()
  })

  it('routes to /(home) after consent when merchant is active', async () => {
    mockGetMerchantStatus.mockResolvedValue({ isActive: true, consentGiven: false })

    const { getByTestId } = render(<MerchantConsentScreen />)

    fireEvent.press(getByTestId('consent-button'))

    await waitFor(() => {
      expect(mockRecordConsent).toHaveBeenCalledWith('mock-id-token')
      expect(mockGetMerchantStatus).toHaveBeenCalled()
      expect(mockReplace).toHaveBeenCalledWith('/(home)')
    })
  })

  it('routes to /(auth)/pending-approval after consent when merchant is inactive', async () => {
    mockGetMerchantStatus.mockResolvedValue({ isActive: false, consentGiven: false })

    const { getByTestId } = render(<MerchantConsentScreen />)

    fireEvent.press(getByTestId('consent-button'))

    await waitFor(() => {
      expect(mockRecordConsent).toHaveBeenCalledWith('mock-id-token')
      expect(mockReplace).toHaveBeenCalledWith('/(auth)/pending-approval')
    })
  })

  it('shows error alert when recordConsent fails', async () => {
    const alertSpy = jest.spyOn(require('react-native').Alert, 'alert')
    mockRecordConsent.mockRejectedValue(new Error('Network error'))

    const { getByTestId } = render(<MerchantConsentScreen />)

    fireEvent.press(getByTestId('consent-button'))

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('خطأ', 'حصل خطأ — حاول مرة أخرى')
    })
  })

  it('consent button has correct accessibilityLabel', () => {
    const { getByTestId } = render(<MerchantConsentScreen />)

    const button = getByTestId('consent-button')
    expect(button.props.accessibilityLabel).toBe('أوافق وأكمل التسجيل')
    expect(button.props.accessibilityRole).toBe('button')
  })

  it('shows footer PDPL note', () => {
    const { getByText } = render(<MerchantConsentScreen />)

    expect(getByText('بالموافقة، بتقبل جمع واستخدام بياناتك وفق القانون المصري 151/2020')).toBeTruthy()
  })
})
