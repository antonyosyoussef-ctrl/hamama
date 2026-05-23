/**
 * WatchStreamScreen Tests — Story 14-3: Live Kitchen Streaming (Customer)
 *
 * Tests:
 * - Renders "جاري الانضمام للبث..." on mount
 * - Shows merchant name in header
 * - "اطلب الآن" button navigates to search screen
 * - Report button shows confirmation alert
 * - Shows "انتهى البث" when joinStream throws STREAM_NOT_LIVE
 */
import React from 'react'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react-native'
import { Alert } from 'react-native'
import WatchStreamScreen from '../watch-stream'

// ── Mocks ────────────────────────────────────────────────────────────────────

const mockPush = jest.fn()
const mockBack = jest.fn()

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({
    streamId: 'stream-1',
    merchantId: 'merchant-1',
    merchantName: 'مطبخ الأم',
  }),
  useRouter: () => ({ push: mockPush, back: mockBack }),
}))

jest.mock('firebase/auth', () => ({
  getAuth: () => ({
    currentUser: { getIdToken: jest.fn().mockResolvedValue('id-token') },
  }),
}))

const mockJoinLiveStream = jest.fn()
const mockLeaveLiveStream = jest.fn()

jest.mock('@hamama/api-client', () => ({
  joinLiveStream: (...args: unknown[]) => mockJoinLiveStream(...args),
  leaveLiveStream: (...args: unknown[]) => mockLeaveLiveStream(...args),
}))

jest.mock('@hamama/ui', () => ({
  lightColors: { primary: '#16a34a', error: '#dc2626' },
  spacing: { sm: 8, md: 12, lg: 16, xl: 20 },
}))

// ── Test helpers ─────────────────────────────────────────────────────────────

function makeJoinResponse(overrides = {}) {
  return {
    streamId: 'stream-1',
    agoraChannelId: 'hamama-stream-1',
    agoraToken: 'stub-viewer-token',
    appId: 'dev-app-id',
    viewerCount: 12,
    ...overrides,
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('WatchStreamScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockLeaveLiveStream.mockResolvedValue(undefined)
  })

  it('shows loading indicator on mount', async () => {
    mockJoinLiveStream.mockReturnValue(new Promise(() => { /* pending */ }))

    render(<WatchStreamScreen />)

    expect(screen.getByText('جاري الانضمام للبث...')).toBeTruthy()
  })

  it('shows merchant name in header', () => {
    mockJoinLiveStream.mockReturnValue(new Promise(() => { /* pending */ }))

    render(<WatchStreamScreen />)

    expect(screen.getByText('مطبخ الأم')).toBeTruthy()
  })

  it('shows viewer count after joining', async () => {
    mockJoinLiveStream.mockResolvedValue(makeJoinResponse({ viewerCount: 7 }))

    render(<WatchStreamScreen />)

    await waitFor(() => {
      expect(screen.getByText(/7/)).toBeTruthy()
    })
  })

  it('"اطلب الآن" button navigates to search', async () => {
    mockJoinLiveStream.mockResolvedValue(makeJoinResponse())

    render(<WatchStreamScreen />)

    await waitFor(() => screen.getByText('🛒 اطلب الآن'))

    fireEvent.press(screen.getByText('🛒 اطلب الآن'))

    expect(mockPush).toHaveBeenCalledWith('/(home)/search')
  })

  it('report button shows Alert', async () => {
    mockJoinLiveStream.mockResolvedValue(makeJoinResponse())
    jest.spyOn(Alert, 'alert')

    render(<WatchStreamScreen />)

    await waitFor(() => screen.getByText('⚑ بلّغ'))

    fireEvent.press(screen.getByText('⚑ بلّغ'))

    expect(Alert.alert).toHaveBeenCalledWith(
      'بلّغ عن البث',
      expect.any(String),
      expect.any(Array),
    )
  })

  it('shows "انتهى البث" when stream is not live', async () => {
    mockJoinLiveStream.mockRejectedValue(new Error('STREAM_NOT_LIVE'))

    render(<WatchStreamScreen />)

    await waitFor(() => {
      expect(screen.getByText('انتهى البث')).toBeTruthy()
    })
  })

  it('calls leaveStream on unmount', async () => {
    mockJoinLiveStream.mockResolvedValue(makeJoinResponse())

    const { unmount } = render(<WatchStreamScreen />)

    await waitFor(() => screen.getByText('🛒 اطلب الآن'))

    act(() => {
      unmount()
    })

    await waitFor(() => {
      expect(mockLeaveLiveStream).toHaveBeenCalledWith('id-token', 'stream-1')
    })
  })
})
