/**
 * Hamama Design System — Theme Context & Provider
 * Story 10.5: Auto Dark Mode After Sunset
 *
 * Provides the effective color scheme (light | dark) to the entire app based on:
 *   - User's theme mode preference: 'light' | 'dark' | 'auto'
 *   - In auto mode: computed from sunrise/sunset using Cairo fallback (offline)
 *   - Animated 300ms cross-fade on visible transitions (disabled when reduce motion is on)
 *
 * Usage:
 *   // In root _layout.tsx (inside AccessibilityProvider):
 *   <ThemeProvider>
 *     <Slot />
 *   </ThemeProvider>
 *
 *   // In any component:
 *   const { isDark, colors, themeMode } = useHamamaTheme()
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  type ReactNode,
} from 'react'
import { Animated, AppState, type AppStateStatus } from 'react-native'
import { lightColors, darkColors } from '../theme/colors'
import { isDaytime } from '../utils/sun-times'
import { useAccessibilityPreferences } from './AccessibilityContext'
import type { ThemeMode } from '../theme/accessibility.types'

// ─── Context shape ────────────────────────────────────────────────────────────

interface ThemeContextValue {
  /** True when dark palette is active */
  isDark: boolean
  /** Active color palette — use this for all color references */
  colors: typeof lightColors
  /** Current raw theme mode preference */
  themeMode: ThemeMode
}

const ThemeContext = createContext<ThemeContextValue>({
  isDark: false,
  colors: lightColors,
  themeMode: 'auto',
})

// ─── Helper ───────────────────────────────────────────────────────────────────

/** Resolve the current effective dark flag from a ThemeMode and current time. */
export function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === 'dark') return true
  if (mode === 'light') return false
  // auto: dark when the sun is below the horizon (Cairo fallback)
  return !isDaytime(new Date())
}

// ─── Provider ─────────────────────────────────────────────────────────────────

interface ThemeProviderProps {
  children: ReactNode
}

/**
 * Must be rendered inside an `AccessibilityProvider`.
 * Reads `themeMode` and `reduceMotion` from AccessibilityPreferences.
 * Applies a 300ms cross-fade when the theme changes while the app is visible
 * (AC4). The animation is skipped when `reduceMotion` is true (AC4).
 */
export function ThemeProvider({ children }: ThemeProviderProps) {
  const { preferences } = useAccessibilityPreferences()
  const { themeMode, reduceMotion } = preferences

  const [isDark, setIsDark] = useState(() => resolveIsDark(themeMode))

  // Stable ref to latest isDark — avoids stale closures in the interval
  const isDarkRef = useRef(isDark)
  isDarkRef.current = isDark

  // Opacity animated value for cross-fade
  const fadeAnim = useRef(new Animated.Value(1)).current

  // Track app foreground state to skip checks when backgrounded
  const appStateRef = useRef<AppStateStatus>('active')

  // ─── Animated transition helper ─────────────────────────────────────────────
  const animateTransition = useCallback(
    (newDark: boolean) => {
      if (reduceMotion) {
        // AC4 — skip animation, apply immediately
        setIsDark(newDark)
        return
      }
      // Fade out (150ms) → swap theme → fade in (150ms) = 300ms total (AC4)
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start(() => {
        setIsDark(newDark)
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }).start()
      })
    },
    [fadeAnim, reduceMotion],
  )

  // ─── React to themeMode preference changes (AC1, AC2, AC3) ──────────────────
  useEffect(() => {
    const next = resolveIsDark(themeMode)
    if (next !== isDarkRef.current) {
      animateTransition(next)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeMode])

  // ─── Auto mode: check every 60 s and on app foreground (AC1, AC2) ───────────
  useEffect(() => {
    if (themeMode !== 'auto') return

    const check = () => {
      if (appStateRef.current !== 'active') return
      const next = !isDaytime(new Date())
      if (next !== isDarkRef.current) {
        animateTransition(next)
      }
    }

    const interval = setInterval(check, 60_000)

    const appStateSub = AppState.addEventListener('change', (state: AppStateStatus) => {
      appStateRef.current = state
      if (state === 'active') check()
    })

    return () => {
      clearInterval(interval)
      appStateSub.remove()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeMode, animateTransition])

  const colors = isDark ? darkColors : lightColors

  return (
    <ThemeContext.Provider value={{ isDark, colors, themeMode }}>
      <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
        {children}
      </Animated.View>
    </ThemeContext.Provider>
  )
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Hook to access the current Hamama theme colors and mode.
 * Must be used inside a `ThemeProvider`.
 */
export function useHamamaTheme(): ThemeContextValue {
  return useContext(ThemeContext)
}
