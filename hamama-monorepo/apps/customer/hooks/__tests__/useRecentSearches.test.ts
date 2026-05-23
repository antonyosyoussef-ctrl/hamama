/**
 * useRecentSearches tests — Story 3.4 Task 10.2
 */
import { renderHook, act } from '@testing-library/react-hooks'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useRecentSearches } from '../useRecentSearches'

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
}))

describe('useRecentSearches', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    ;(AsyncStorage.getItem as jest.Mock).mockResolvedValue(null)
  })

  it('starts with empty recent searches', async () => {
    const { result, waitForNextUpdate } = renderHook(() => useRecentSearches())

    // Wait for async loading
    await act(async () => {
      await waitForNextUpdate().catch(() => {})
    })

    expect(result.current.recentSearches).toEqual([])
  })

  it('adds search to recent list', async () => {
    const { result, waitForNextUpdate } = renderHook(() => useRecentSearches())

    await act(async () => {
      await waitForNextUpdate().catch(() => {})
    })

    await act(async () => {
      await result.current.addSearch('حليب')
    })

    expect(result.current.recentSearches).toContain('حليب')
    expect(AsyncStorage.setItem).toHaveBeenCalled()
  })

  it('caps recent searches at 5', async () => {
    const { result, waitForNextUpdate } = renderHook(() => useRecentSearches())

    await act(async () => {
      await waitForNextUpdate().catch(() => {})
    })

    // Add 6 searches
    for (const term of ['a', 'b', 'c', 'd', 'e', 'f']) {
      await act(async () => {
        await result.current.addSearch(term)
      })
    }

    expect(result.current.recentSearches).toHaveLength(5)
    // Most recent should be first
    expect(result.current.recentSearches[0]).toBe('f')
    // Oldest ('a') should have been evicted
    expect(result.current.recentSearches).not.toContain('a')
  })

  it('clears all recent searches', async () => {
    const { result, waitForNextUpdate } = renderHook(() => useRecentSearches())

    await act(async () => {
      await waitForNextUpdate().catch(() => {})
    })

    await act(async () => {
      await result.current.addSearch('test')
    })

    await act(async () => {
      await result.current.clearSearches()
    })

    expect(result.current.recentSearches).toEqual([])
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith('hamama_recent_searches')
  })

  it('deduplicates searches (moves to front)', async () => {
    const { result, waitForNextUpdate } = renderHook(() => useRecentSearches())

    await act(async () => {
      await waitForNextUpdate().catch(() => {})
    })

    await act(async () => {
      await result.current.addSearch('حليب')
    })
    await act(async () => {
      await result.current.addSearch('جبنة')
    })
    await act(async () => {
      await result.current.addSearch('حليب') // re-add
    })

    expect(result.current.recentSearches[0]).toBe('حليب')
    expect(result.current.recentSearches).toHaveLength(2)
  })
})
