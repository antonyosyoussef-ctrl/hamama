/**
 * Hamama Design System — Accessibility Context & Provider
 * Story 10.1: In-App Accessibility Settings Screen
 *
 * Provides accessibility preferences to the entire app via React context.
 * Preferences are persisted locally with AsyncStorage and loaded before main
 * screens render (AC5 — persistence).
 *
 * Usage:
 *   // In root _layout.tsx:
 *   <AccessibilityProvider>
 *     <Slot />
 *   </AccessibilityProvider>
 *
 *   // In any component:
 *   const { preferences, updatePreference } = useAccessibilityPreferences()
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { AccessibilityPreferences } from '../theme/accessibility.types'
import {
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  ACCESSIBILITY_STORAGE_KEY,
} from '../theme/accessibility.types'

interface AccessibilityContextValue {
  /** Current accessibility preferences */
  preferences: AccessibilityPreferences
  /** Update a single preference key and persist to AsyncStorage */
  updatePreference: <K extends keyof AccessibilityPreferences>(
    key: K,
    value: AccessibilityPreferences[K],
  ) => Promise<void>
  /** True once preferences have been loaded from AsyncStorage (AC5) */
  isLoaded: boolean
}

const AccessibilityContext = createContext<AccessibilityContextValue>({
  preferences: DEFAULT_ACCESSIBILITY_PREFERENCES,
  updatePreference: async () => {},
  isLoaded: false,
})

interface AccessibilityProviderProps {
  children: ReactNode
}

/**
 * Wrap your app root with this provider.
 * Preferences load from AsyncStorage on mount — `isLoaded` becomes true
 * once complete so root layouts can gate rendering (AC5).
 */
export function AccessibilityProvider({ children }: AccessibilityProviderProps) {
  const [preferences, setPreferences] = useState<AccessibilityPreferences>(
    DEFAULT_ACCESSIBILITY_PREFERENCES,
  )
  const [isLoaded, setIsLoaded] = useState(false)

  // Load persisted preferences from AsyncStorage on mount (AC5)
  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const stored = await AsyncStorage.getItem(ACCESSIBILITY_STORAGE_KEY)
        if (stored) {
          const parsed = JSON.parse(stored) as Partial<AccessibilityPreferences>
          // Merge with defaults to handle schema additions gracefully
          setPreferences({ ...DEFAULT_ACCESSIBILITY_PREFERENCES, ...parsed })
        }
      } catch {
        // Failed to load — silently fall back to defaults
      } finally {
        setIsLoaded(true)
      }
    }
    void loadPreferences()
  }, [])

  const updatePreference = useCallback(
    async <K extends keyof AccessibilityPreferences>(
      key: K,
      value: AccessibilityPreferences[K],
    ) => {
      const updated = { ...preferences, [key]: value }
      setPreferences(updated)
      try {
        await AsyncStorage.setItem(ACCESSIBILITY_STORAGE_KEY, JSON.stringify(updated))
      } catch {
        // Storage write failed — state is still updated in memory for the session
      }
    },
    [preferences],
  )

  return (
    <AccessibilityContext.Provider value={{ preferences, updatePreference, isLoaded }}>
      {children}
    </AccessibilityContext.Provider>
  )
}

/**
 * Hook to read and update accessibility preferences from context.
 * Must be used inside an `AccessibilityProvider`.
 */
export function useAccessibilityPreferences(): AccessibilityContextValue {
  return useContext(AccessibilityContext)
}
