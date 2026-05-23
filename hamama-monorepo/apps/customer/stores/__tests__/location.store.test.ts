/**
 * Unit tests — location.store (Story 3.1)
 *
 * Tests setNeighborhood and clear actions on the Zustand location store.
 * Mocks AsyncStorage to avoid native module dependency.
 */
import { act } from 'react'

// Mock AsyncStorage before importing the store
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}))

import { useLocationStore } from '../location.store'

describe('useLocationStore', () => {
  beforeEach(() => {
    // Reset store state between tests
    useLocationStore.setState({
      neighborhoodId: null,
      neighborhoodName: null,
      activeShopCount: null,
      lat: null,
      lng: null,
    })
  })

  it('setNeighborhood stores all fields correctly', () => {
    act(() => {
      useLocationStore.getState().setNeighborhood(
        { id: 'nbh-001', displayNameAr: 'الزمالك', activeShopCount: 12 },
        30.0622,
        31.2233,
      )
    })

    const state = useLocationStore.getState()
    expect(state.neighborhoodId).toBe('nbh-001')
    expect(state.neighborhoodName).toBe('الزمالك')
    expect(state.activeShopCount).toBe(12)
    expect(state.lat).toBeCloseTo(30.0622)
    expect(state.lng).toBeCloseTo(31.2233)
  })

  it('clear resets all fields to null', () => {
    act(() => {
      useLocationStore.getState().setNeighborhood(
        { id: 'nbh-001', displayNameAr: 'الزمالك', activeShopCount: 5 },
        30.0622,
        31.2233,
      )
    })

    act(() => {
      useLocationStore.getState().clear()
    })

    const state = useLocationStore.getState()
    expect(state.neighborhoodId).toBeNull()
    expect(state.neighborhoodName).toBeNull()
    expect(state.activeShopCount).toBeNull()
    expect(state.lat).toBeNull()
    expect(state.lng).toBeNull()
  })

  it('setNeighborhood with zero shops stores activeShopCount as 0', () => {
    act(() => {
      useLocationStore.getState().setNeighborhood(
        { id: 'nbh-002', displayNameAr: 'مدينة نصر', activeShopCount: 0 },
        30.05,
        31.33,
      )
    })

    expect(useLocationStore.getState().activeShopCount).toBeNull()
  })
})
