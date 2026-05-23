/**
 * useTablet — Shared responsive breakpoint hook
 * Story 10.3: Tablet Responsive Layouts
 *
 * Returns true when the current window width is >= TABLET_BREAKPOINT (600dp).
 * Use this in both customer and merchant apps for consistent tablet detection.
 *
 * AC1–AC6: Breakpoint is shared across apps; phone layouts unchanged below 600dp.
 */

import { useWindowDimensions } from 'react-native'

/** Width (dp) at which tablet layout activates. */
export const TABLET_BREAKPOINT = 600

/**
 * Returns `true` when the device/window width is tablet-sized (≥ 600dp).
 * Reactively updates on dimension changes (e.g. orientation change).
 */
export function useTablet(): boolean {
  const { width } = useWindowDimensions()
  return width >= TABLET_BREAKPOINT
}
