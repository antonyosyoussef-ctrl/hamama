/**
 * useRecentSearches — Story 3.4 AC6
 *
 * Manages recent product search queries in AsyncStorage.
 * Caps at 5 entries, deduplicates, and provides clear functionality.
 */
import { useState, useEffect, useCallback } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'

const STORAGE_KEY = 'hamama_recent_searches'
const MAX_RECENT = 5

export function useRecentSearches() {
  const [recentSearches, setRecentSearches] = useState<string[]>([])

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as string[]
          setRecentSearches(parsed)
        } catch {
          // Corrupted data — reset
          setRecentSearches([])
        }
      }
    })
  }, [])

  const addSearch = useCallback(async (query: string) => {
    const trimmed = query.trim()
    if (!trimmed) return

    setRecentSearches((prev) => {
      const filtered = prev.filter((s) => s !== trimmed)
      const updated = [trimmed, ...filtered].slice(0, MAX_RECENT)
      return updated
    })
    // Persist outside setState to avoid side effects in updater
    const raw = await AsyncStorage.getItem(STORAGE_KEY)
    const current = raw ? (JSON.parse(raw) as string[]) : []
    const filtered = current.filter((s) => s !== trimmed)
    const updated = [trimmed, ...filtered].slice(0, MAX_RECENT)
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  }, [])

  const clearSearches = useCallback(async () => {
    setRecentSearches([])
    await AsyncStorage.removeItem(STORAGE_KEY)
  }, [])

  return { recentSearches, addSearch, clearSearches }
}
