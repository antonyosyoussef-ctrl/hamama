/**
 * CardPaymentInternationalScreen Tests — Story 14-1: International Card Payments (Visa/Mastercard)
 *
 * AC3: WebView renders with correct Paymob iframe URL.
 * AC3: Success postMessage (success=true in URL) navigates to order-confirmation.
 * AC4: Failure URL (success=false) shows Arabic retry error.
 * AC3: Load error shows retry button.
 */
import React from 'react'
import { render, waitFor, fireEvent, act } from '@testing-library/react-native'

// ─── Router mock ──────────────────────────────────────────────────────────────

const mockReplace = jest.fn()
const mockBack = jest.fn()
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ orderId: 'order-uuid-001' }),
  useRouter: () => ({ replace: mockReplace, back: mockBack }),
}))

// ─── Firebase mock ────────────────────────────────────────────────────────────

const mockGetIdToken = jest.fn().mockResolvedValue('mock-id-token')
jest.mock('firebase/auth', () => ({
  getAuth: () => ({
    currentUser: { getIdToken: mockGetIdToken },
  }),
}))

// ─── API client mock ──────────────────────────────────────────────────────────

const mockInitiateIntlCard = jest.fn()
jest.mock('@hamama/api-client', () => ({
  initiateInternationalCardPayment: (...args: unknown[]) =>
    mockInitiateIntlCard(...args),
}))

// ─── UI / design system mock ─────────────────────────────────────────────────

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#fff',
    surface: '#f5f5f5',
    text: '#111',
    textSecondary: '#555',
    primary: '#00C853',
    onPrimary: '#fff',
    error: '#D32F2F',
    border: '#ddd',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
}))

// ─── WebView mock ─────────────────────────────────────────────────────────────

let capturedOnNavigationStateChange: ((state: { url: string }) => void) | undefined

jest.mock('react-native-webview', () => {
  const { View } = require('react-native')
  return {
    __esModule: true,
    default: (props: {
      source?: { uri?: string }
      onNavigationStateChange?: (state: { url: string }) => void
      testID?: string
    }) => {
      capturedOnNavigationStateChange = props.onNavigationStateChange
      return <View testID={props.testID ?? 'webview'} />
    },
    WebView: (props: {
      source?: { uri?: string }
      onNavigationStateChange?: (state: { url: string }) => void
      testID?: string
    }) => {
      capturedOnNavigationStateChange = props.onNavigationStateChange
      return <View testID={props.testID ?? 'webview'} />
    },
  }
})

// ─── Subject under test ───────────────────────────────────────────────────────

import CardPaymentInternationalScreen from '../card-payment-international'

// ─── Helpers ──────────────────────────────────────────────────────────────────

const IFRAME_URL =
  'https://accept.paymob.com/api/acceptance/iframes/555?payment_token=tok123'

function setup() {
  capturedOnNavigationStateChange = undefined
  mockReplace.mockReset()
  mockBack.mockReset()
  mockInitiateIntlCard.mockReset()
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('CardPaymentInternationalScreen — Story 14-1', () => {
  beforeEach(() => setup())

  // ── AC3: WebView renders with correct iframe URL ──────────────────────────

  it('AC3: renders WebView with the URL returned by initiateInternationalCardPayment', async () => {
    mockInitiateIntlCard.mockResolvedValue({
      paymentToken: 'tok123',
      iframeUrl: IFRAME_URL,
    })

    const { getByTestId } = render(<CardPaymentInternationalScreen />)

    // Initially shows loading spinner
    expect(getByTestId('loading-indicator')).toBeTruthy()

    // Wait for async URL fetch to complete and WebView to appear
    await waitFor(() => expect(getByTestId('intl-card-webview')).toBeTruthy())

    expect(mockInitiateIntlCard).toHaveBeenCalledWith('mock-id-token', 'order-uuid-001')
  })

  // ── AC3: Success URL navigates to order-confirmation ─────────────────────

  it('AC3: success URL navigates to order-confirmation with international_card paymentMethod', async () => {
    mockInitiateIntlCard.mockResolvedValue({
      paymentToken: 'tok123',
      iframeUrl: IFRAME_URL,
    })

    render(<CardPaymentInternationalScreen />)
    await waitFor(() => expect(capturedOnNavigationStateChange).toBeDefined())

    act(() => {
      capturedOnNavigationStateChange!({
        url: 'https://accept.paymob.com/api/acceptance/post_pay?success=true&is_3d_secure=true',
      })
    })

    await waitFor(
      () =>
        expect(mockReplace).toHaveBeenCalledWith(
          expect.objectContaining({
            pathname: '/(home)/order-confirmation',
            params: expect.objectContaining({
              orderId: 'order-uuid-001',
              paymentMethod: 'international_card',
            }),
          }),
        ),
      { timeout: 2000 },
    )
  })

  // ── AC4: Failure URL shows Arabic retry error ─────────────────────────────

  it('AC4: failure URL shows Arabic declined-card error message', async () => {
    mockInitiateIntlCard.mockResolvedValue({
      paymentToken: 'tok123',
      iframeUrl: IFRAME_URL,
    })

    const { findByText } = render(<CardPaymentInternationalScreen />)
    await waitFor(() => expect(capturedOnNavigationStateChange).toBeDefined())

    act(() => {
      capturedOnNavigationStateChange!({
        url: 'https://accept.paymob.com/api/acceptance/post_pay?success=false',
      })
    })

    const errMsg = await findByText(
      'تم رفض البطاقة — جرب مرة أخرى أو استخدم طريقة دفع مختلفة',
    )
    expect(errMsg).toBeTruthy()
  })

  // ── AC3: Network error shows retry button ─────────────────────────────────

  it('AC3: network error shows Arabic load-error message and retry button', async () => {
    mockInitiateIntlCard.mockRejectedValue(new Error('Network Error'))

    const { findByText } = render(<CardPaymentInternationalScreen />)

    const errorMsg = await findByText('تعذر تحميل صفحة الدفع. حاول مرة أخرى.')
    expect(errorMsg).toBeTruthy()

    const retryBtn = await findByText('إعادة المحاولة')
    expect(retryBtn).toBeTruthy()
  })

  // ── Retry button re-fetches URL ───────────────────────────────────────────

  it('retry button re-calls initiateInternationalCardPayment', async () => {
    mockInitiateIntlCard.mockRejectedValueOnce(new Error('Timeout'))
    mockInitiateIntlCard.mockResolvedValue({
      paymentToken: 'tok456',
      iframeUrl: IFRAME_URL,
    })

    const { findByText, getByTestId } = render(<CardPaymentInternationalScreen />)

    const retryBtn = await findByText('إعادة المحاولة')
    fireEvent.press(retryBtn)

    await waitFor(() => expect(getByTestId('intl-card-webview')).toBeTruthy())
    expect(mockInitiateIntlCard).toHaveBeenCalledTimes(2)
  })
})
