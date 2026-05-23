/**
 * Hamama Design System — RTL Hook
 * Source: epics.md AC4, NFR-05.4
 *
 * Arabic is the primary language (ar-EG), RTL layout is enforced.
 * Call `I18nManager.forceRTL(true)` in each app's root layout.
 */

import { I18nManager } from 'react-native'

/**
 * Returns whether RTL layout is currently active.
 * Wraps `I18nManager.isRTL` for convenience in components.
 */
export function useRTL(): boolean {
  return I18nManager.isRTL
}
