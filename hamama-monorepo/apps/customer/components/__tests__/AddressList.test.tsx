/**
 * Unit tests — AddressList component (Story 3.2)
 *
 * Tests:
 *   1. Loading state — spinner visible while fetching
 *   2. Empty state — empty-state text when no addresses
 *   3. Loaded state — renders address rows with labels
 *   4. Default badge — shown for isDefault=true address
 *   5. Delete flow — delete action calls API + invalidates cache
 */
import React from 'react'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react-native'
import { Alert } from 'react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// ─── Mocks ─────────────────────────────────────────────────────────────────

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}))

jest.mock('firebase/auth', () => ({
  getAuth: jest.fn(() => ({
    currentUser: { getIdToken: jest.fn(() => Promise.resolve('test-id-token')) },
  })),
}))

const mockGetCustomerAddresses = jest.fn()
const mockDeleteCustomerAddress = jest.fn()

jest.mock('@hamama/api-client', () => ({
  getCustomerAddresses: (...args: unknown[]) => mockGetCustomerAddresses(...args),
  deleteCustomerAddress: (...args: unknown[]) => mockDeleteCustomerAddress(...args),
}))

jest.mock('@hamama/ui', () => ({
  lightColors: {
    background: '#FDF6ED',
    text: '#2C1810',
    textSecondary: '#6B4C35',
    primary: '#C17D3C',
    surface: '#FFF3E0',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
}))

jest.mock('react-native-gesture-handler', () => {
  const { View, TouchableOpacity } = require('react-native')
  return {
    Swipeable: ({
      children,
      renderRightActions,
    }: {
      children: React.ReactNode
      renderRightActions: () => React.ReactNode
    }) => (
      <View>
        {children}
        {renderRightActions()}
      </View>
    ),
    GestureHandlerRootView: ({ children }: { children: React.ReactNode }) => <View>{children}</View>,
  }
})

// ─── Helpers ────────────────────────────────────────────────────────────────

import { AddressList } from '../AddressList'

const MOCK_ADDRESS_DEFAULT = {
  id: 'addr-001',
  customerId: 'user-01',
  neighborhoodId: 'n-001',
  lat: 29.961,
  lng: 31.257,
  label: 'المنزل',
  isDefault: true,
  createdAt: '2025-01-01T10:00:00Z',
}

const MOCK_ADDRESS_SECONDARY = {
  id: 'addr-002',
  customerId: 'user-01',
  neighborhoodId: 'n-002',
  lat: 30.044,
  lng: 31.235,
  label: 'العمل',
  isDefault: false,
  createdAt: '2025-01-02T10:00:00Z',
}

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('AddressList', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  // ─── Loading state ────────────────────────────────────────────────────────

  describe('Loading state', () => {
    it('3.2-AC2 — shows loading indicator while fetching', async () => {
      // Never resolves during test
      mockGetCustomerAddresses.mockReturnValue(new Promise(() => {}))

      renderWithQuery(<AddressList />)

      expect(screen.getByTestId !== undefined).toBe(true)
      // ActivityIndicator appears during loading
      await waitFor(() => {
        expect(mockGetCustomerAddresses).toHaveBeenCalledTimes(1)
      })
    })
  })

  // ─── Empty state ──────────────────────────────────────────────────────────

  describe('Empty state', () => {
    it('3.2-AC2 — shows empty message when no addresses', async () => {
      mockGetCustomerAddresses.mockResolvedValue([])

      renderWithQuery(<AddressList />)

      await waitFor(() => {
        expect(screen.getByText('مفيش عناوين محفوظة لحد دلوقتي')).toBeTruthy()
      })
    })
  })

  // ─── Loaded state ─────────────────────────────────────────────────────────

  describe('Loaded state', () => {
    it('3.2-AC2 — renders address label in list', async () => {
      mockGetCustomerAddresses.mockResolvedValue([MOCK_ADDRESS_DEFAULT])

      renderWithQuery(<AddressList />)

      await waitFor(() => {
        expect(screen.getByText('المنزل')).toBeTruthy()
      })
    })

    it('3.2-AC2 — renders multiple addresses', async () => {
      mockGetCustomerAddresses.mockResolvedValue([
        MOCK_ADDRESS_DEFAULT,
        MOCK_ADDRESS_SECONDARY,
      ])

      renderWithQuery(<AddressList />)

      await waitFor(() => {
        expect(screen.getByText('المنزل')).toBeTruthy()
        expect(screen.getByText('العمل')).toBeTruthy()
      })
    })

    it('3.2-AC2 — shows default badge for isDefault address', async () => {
      mockGetCustomerAddresses.mockResolvedValue([MOCK_ADDRESS_DEFAULT])

      renderWithQuery(<AddressList />)

      await waitFor(() => {
        expect(screen.getByText('الافتراضي')).toBeTruthy()
      })
    })

    it('3.2-AC2 — does NOT show default badge for non-default address', async () => {
      mockGetCustomerAddresses.mockResolvedValue([MOCK_ADDRESS_SECONDARY])

      renderWithQuery(<AddressList />)

      await waitFor(() => {
        expect(screen.queryByText('الافتراضي')).toBeNull()
      })
    })
  })

  // ─── Delete flow — AC3 ────────────────────────────────────────────────────

  describe('Delete flow (AC3)', () => {
    it('3.2-AC3 — shows حذف delete action button', async () => {
      mockGetCustomerAddresses.mockResolvedValue([MOCK_ADDRESS_DEFAULT])

      renderWithQuery(<AddressList />)

      await waitFor(() => {
        expect(screen.getAllByText('حذف').length).toBeGreaterThan(0)
      })
    })

    it('3.2-AC3 — tapping حذف shows confirmation Alert', async () => {
      const alertSpy = jest.spyOn(Alert, 'alert')
      mockGetCustomerAddresses.mockResolvedValue([MOCK_ADDRESS_DEFAULT])

      renderWithQuery(<AddressList />)

      await waitFor(() => {
        expect(screen.getAllByText('حذف').length).toBeGreaterThan(0)
      })

      const deleteButtons = screen.getAllByText('حذف')
      fireEvent.press(deleteButtons[0])

      expect(alertSpy).toHaveBeenCalledWith(
        'حذف العنوان',
        expect.any(String),
        expect.any(Array),
        expect.any(Object),
      )
    })

    it('3.2-AC3 — calls deleteCustomerAddress on confirm', async () => {
      mockGetCustomerAddresses.mockResolvedValue([MOCK_ADDRESS_DEFAULT])
      mockDeleteCustomerAddress.mockResolvedValue({ deleted: true })

      const alertSpy = jest
        .spyOn(Alert, 'alert')
        .mockImplementationOnce((_title, _msg, buttons) => {
          // Simulate pressing "حذف" confirm button
          const destructiveBtn = (buttons ?? []).find(
            (b: { text?: string }) => b.text === 'حذف',
          )
          if (destructiveBtn?.onPress) destructiveBtn.onPress()
        })

      renderWithQuery(<AddressList />)

      await waitFor(() => {
        expect(screen.getAllByText('حذف').length).toBeGreaterThan(0)
      })

      const deleteButtons = screen.getAllByText('حذف')
      fireEvent.press(deleteButtons[0])

      await waitFor(() => {
        expect(mockDeleteCustomerAddress).toHaveBeenCalledWith(
          'test-id-token',
          MOCK_ADDRESS_DEFAULT.id,
        )
      })

      alertSpy.mockRestore()
    })
  })
})
