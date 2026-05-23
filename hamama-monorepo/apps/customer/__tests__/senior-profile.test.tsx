/**
 * Customer app tests for Story 7.5 — Senior Profile UI
 *
 * Covers:
 *  AC1 — Toggle `أنا كبير سن` renders and toggles isSenior state
 *  AC2 — Trusted phone input appears when senior is toggled on
 *  AC2 — Validates Egyptian mobile format before PATCH request
 *  AC6 — Remove trusted phone sends null to the API
 */

import React from 'react'
import { render, fireEvent, waitFor, act } from '@testing-library/react-native'
import fetchMock from 'jest-fetch-mock'

// ─── Mocks ──────────────────────────────────────────────────────────────────

fetchMock.enableMocks()

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), back: jest.fn() }),
}))

jest.mock('firebase/auth', () => ({
  getAuth: () => ({
    currentUser: { getIdToken: jest.fn().mockResolvedValue('mock-id-token') },
  }),
  signOut: jest.fn().mockResolvedValue(undefined),
}))

jest.mock('@hamama/api-client', () => ({
  requestAccountDeletion: jest.fn(),
}))

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#fff',
    surface: '#f5f5f5',
    text: '#111',
    textSecondary: '#666',
    primary: '#2563eb',
    border: '#e0e0e0',
    error: '#dc2626',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
}))

// ─── Subject ─────────────────────────────────────────────────────────────────

import CustomerProfileScreen from '../app/(home)/profile'

// ─── Test Suite ──────────────────────────────────────────────────────────────

describe('CustomerProfileScreen — Story 7.5 Senior Profile UI', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    fetchMock.resetMocks()
    fetchMock.mockResponseOnce(
      JSON.stringify({ saved: true, isSenior: true, trustedContactPhoneMasked: null }),
    )
  })

  // ─── AC1: Senior toggle ──────────────────────────────────────────────────

  it('AC1 — renders أنا كبير سن toggle', () => {
    const { getByLabelText } = render(<CustomerProfileScreen />)
    expect(getByLabelText('أنا كبير سن')).toBeTruthy()
  })

  it('AC1 — toggling senior switch saves on PATCH profile', async () => {
    const { getByLabelText } = render(<CustomerProfileScreen />)

    const seniorSwitch = getByLabelText('أنا كبير سن')
    fireEvent(seniorSwitch, 'valueChange', true)

    // Save button
    const saveButton = getByLabelText('حفظ إعدادات كبار السن')
    await act(async () => {
      fireEvent.press(saveButton)
    })

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/customers/me/profile'),
        expect.objectContaining({ method: 'PATCH' }),
      )
    })

    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string)
    expect(body.isSenior).toBe(true)
  })

  // ─── AC2: Trusted phone field ────────────────────────────────────────────

  it('AC2 — trusted phone input is NOT visible when senior toggle is off', () => {
    const { queryByLabelText } = render(<CustomerProfileScreen />)
    expect(queryByLabelText('رقم موبايل فرد من الأسرة')).toBeNull()
  })

  it('AC2 — trusted phone input appears after toggling senior on', () => {
    const { getByLabelText, queryByLabelText } = render(<CustomerProfileScreen />)

    const seniorSwitch = getByLabelText('أنا كبير سن')
    fireEvent(seniorSwitch, 'valueChange', true)

    expect(queryByLabelText('رقم موبايل فرد من الأسرة')).toBeTruthy()
  })

  it('AC2 — shows error alert for invalid Egyptian phone format', async () => {
    const alertSpy = jest.spyOn(require('react-native').Alert, 'alert')
    const { getByLabelText } = render(<CustomerProfileScreen />)

    // Enable senior
    fireEvent(getByLabelText('أنا كبير سن'), 'valueChange', true)

    // Enter invalid phone
    fireEvent.changeText(getByLabelText('رقم موبايل فرد من الأسرة'), '0501234567')

    await act(async () => {
      fireEvent.press(getByLabelText('حفظ إعدادات كبار السن'))
    })

    expect(alertSpy).toHaveBeenCalledWith('رقم غلط', expect.stringContaining('01'))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('AC2 — accepts valid Egyptian phone and sends it in PATCH body', async () => {
    fetchMock.mockResponseOnce(
      JSON.stringify({ saved: true, isSenior: true, trustedContactPhoneMasked: '010****5678' }),
    )
    const { getByLabelText } = render(<CustomerProfileScreen />)

    fireEvent(getByLabelText('أنا كبير سن'), 'valueChange', true)
    fireEvent.changeText(getByLabelText('رقم موبايل فرد من الأسرة'), '01012345678')

    await act(async () => {
      fireEvent.press(getByLabelText('حفظ إعدادات كبار السن'))
    })

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string)
    expect(body.trustedContactPhone).toBe('01012345678')
  })

  // ─── AC6: Remove trusted phone ────────────────────────────────────────────

  it('AC6 — remove button sends null for trustedContactPhone', async () => {
    fetchMock.mockResponseOnce(
      JSON.stringify({ saved: true, isSenior: true, trustedContactPhoneMasked: null }),
    )
    const { getByLabelText } = render(<CustomerProfileScreen />)

    // Enable senior and fill in phone so remove button appears
    fireEvent(getByLabelText('أنا كبير سن'), 'valueChange', true)
    fireEvent.changeText(getByLabelText('رقم موبايل فرد من الأسرة'), '01012345678')

    // Remove button appears
    const removeBtn = getByLabelText('إزالة رقم الأسرة المحفوظ')
    await act(async () => {
      fireEvent.press(removeBtn)
    })

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string)
    expect(body.trustedContactPhone).toBeNull()
  })
})
