/**
 * Tests for OfflineStateBanner — Story 5.4: Offline Order Queue with Auto-Sync
 *
 * Covers:
 * - renders nothing when syncState is 'idle'
 * - renders offline message with count when syncState is 'offline'
 * - renders offline message without count when pendingCount is 0
 * - renders syncing message when syncState is 'syncing'
 * - renders synced message when syncState is 'synced'
 * - applies accessibilityLiveRegion="polite" for screen readers
 */
import React from 'react'
import { render } from '@testing-library/react-native'
import { OfflineStateBanner } from '../components/OfflineStateBanner'

// Mock @hamama/ui
jest.mock('@hamama/ui', () => ({
  lightColors: {
    success: '#3A7C52',
    primary: '#C17D3C',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
}))

describe('OfflineStateBanner', () => {
  it('renders nothing when syncState is idle', () => {
    const { queryByTestId } = render(
      <OfflineStateBanner syncState="idle" pendingCount={0} />,
    )
    expect(queryByTestId('offline-state-banner')).toBeNull()
  })

  it('renders offline message with queue count when pendingCount > 0', () => {
    const { getByTestId, getByText } = render(
      <OfflineStateBanner syncState="offline" pendingCount={3} />,
    )
    expect(getByTestId('offline-state-banner')).toBeTruthy()
    expect(getByText('أنت offline - الأوردرات بتتحفظ محلياً (3)')).toBeTruthy()
  })

  it('renders offline message without count when pendingCount is 0', () => {
    const { getByText } = render(
      <OfflineStateBanner syncState="offline" pendingCount={0} />,
    )
    expect(getByText('أنت offline - الأوردرات بتتحفظ محلياً')).toBeTruthy()
  })

  it('renders syncing message when syncState is syncing', () => {
    const { getByText } = render(
      <OfflineStateBanner syncState="syncing" pendingCount={2} />,
    )
    expect(getByText('جاري المزامنة...')).toBeTruthy()
  })

  it('renders synced message when syncState is synced', () => {
    const { getByText } = render(
      <OfflineStateBanner syncState="synced" pendingCount={0} />,
    )
    expect(getByText('تمت المزامنة ✓')).toBeTruthy()
  })

  it('has accessibilityLiveRegion polite for screen readers', () => {
    const { getByTestId } = render(
      <OfflineStateBanner syncState="offline" pendingCount={1} />,
    )
    expect(getByTestId('offline-state-banner').props.accessibilityLiveRegion).toBe('polite')
  })
})
