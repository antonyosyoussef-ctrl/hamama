/**
 * Home Screen integration tests — Story 3.3
 */
import React from 'react'
import { render } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// Mock modules before importing component
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}))

jest.mock('firebase/auth', () => ({
  getAuth: () => ({
    currentUser: { displayName: 'يوسف بشرى', getIdToken: jest.fn(() => Promise.resolve('test-token')) },
  }),
}))

jest.mock('../../../stores/location.store', () => ({
  useLocationStore: jest.fn((selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      neighborhoodId: 'nb-001',
      neighborhoodName: 'شارع فيصل',
      activeShopCount: 12,
      lat: 29.961,
      lng: 31.257,
    }),
  ),
}))

jest.mock('../../../stores/cart.store', () => ({
  useCartStore: jest.fn((selector: (s: Record<string, unknown>) => unknown) =>
    selector({ totalItems: 0, merchantCount: 0, items: [] }),
  ),
}))

jest.mock('@hamama/api-client', () => ({
  getPopularProducts: jest.fn(() => Promise.resolve({ products: [], total: 0 })),
  getLastOrder: jest.fn(() => Promise.resolve(null)),
}))

jest.mock('@react-native-community/netinfo', () => ({
  addEventListener: jest.fn(() => jest.fn()),
}))

import CustomerHomeScreen from '../index'

describe('CustomerHomeScreen', () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  function renderScreen() {
    return render(
      <QueryClientProvider client={queryClient}>
        <CustomerHomeScreen />
      </QueryClientProvider>,
    )
  }

  beforeEach(() => {
    queryClient.clear()
  })

  it('renders greeting text', () => {
    const { getByText } = renderScreen()
    // Greeting should contain يوسف (first name from mocked displayName)
    expect(getByText(/يوسف/)).toBeTruthy()
  })

  it('renders search bar', () => {
    const { getByText } = renderScreen()
    expect(getByText('دور على أي حاجة...')).toBeTruthy()
  })

  it('renders category chips', () => {
    const { getByText } = renderScreen()
    expect(getByText('ألبان')).toBeTruthy()
    expect(getByText('بقالة')).toBeTruthy()
  })
})
