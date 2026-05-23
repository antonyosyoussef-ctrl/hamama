/**
 * usePolicyContent — Story 15-7 (AC1, AC5)
 *
 * Fetches the published policy for a given key from the API.
 * Caches the response in AsyncStorage so the policy is available offline.
 * Returns `fromCache: true` when offline, along with the last-fetched timestamp.
 */
import { useState, useEffect } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'

export interface PolicyContent {
  id: string
  key: string
  title: string
  bodyAr: string
  summaryAr: string
  version: string
  publishedAt: string
}

interface PolicyCacheEntry {
  policy: PolicyContent
  cachedAt: string // ISO date string
}

export interface UsePolicyContentResult {
  policy: PolicyContent | null
  isLoading: boolean
  isError: boolean
  fromCache: boolean
  cachedAt: string | null
}

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000'
const CACHE_TTL_MS = 60 * 60 * 1000 // 1 hour

function cacheKey(key: string) {
  return `@hamama:policy:${key}`
}

export function usePolicyContent(key: string): UsePolicyContentResult {
  const [policy, setPolicy] = useState<PolicyContent | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isError, setIsError] = useState(false)
  const [fromCache, setFromCache] = useState(false)
  const [cachedAt, setCachedAt] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      setIsError(false)

      // 1. Try to load from AsyncStorage cache
      try {
        const raw = await AsyncStorage.getItem(cacheKey(key))
        if (raw) {
          const entry: PolicyCacheEntry = JSON.parse(raw) as PolicyCacheEntry
          if (!cancelled) {
            setPolicy(entry.policy)
            setFromCache(true)
            setCachedAt(entry.cachedAt)
            setIsLoading(false)
          }
          // If cache is still fresh, skip the network request
          const ageMs = Date.now() - new Date(entry.cachedAt).getTime()
          if (ageMs < CACHE_TTL_MS) {
            return
          }
        }
      } catch {
        // Cache miss or parse error — continue to network
      }

      // 2. Fetch from API
      try {
        const response = await fetch(`${API_BASE}/api/v1/policy/${key}`)
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }
        const data = (await response.json()) as PolicyContent
        if (!cancelled) {
          setPolicy(data)
          setFromCache(false)
          setCachedAt(null)
          setIsLoading(false)
        }
        // Persist to cache
        const entry: PolicyCacheEntry = { policy: data, cachedAt: new Date().toISOString() }
        await AsyncStorage.setItem(cacheKey(key), JSON.stringify(entry))
      } catch {
        if (!cancelled) {
          // If we already have cached data, stay with it and don't show error
          if (policy === null) {
            setIsError(true)
          }
          setIsLoading(false)
        }
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return { policy, isLoading, isError, fromCache, cachedAt }
}
