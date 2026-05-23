/**
 * Hamama Design System — Typography Tokens
 * Source: ux-design-specification.md UX-DR2
 *
 * Primary font: Tajawal (Arabic-first, direct TTF loading via expo-font)
 * All body text minimum 16sp — no fixed font sizes override system text scale (NFR-05.5)
 *
 * Story 15-8: Replaced @expo-google-fonts/tajawal (no SemiBold) with direct TTF files.
 * Font files must be placed at packages/ui/src/assets/fonts/:
 *   Tajawal-Regular.ttf  (400)
 *   Tajawal-Medium.ttf   (500)
 *   Tajawal-SemiBold.ttf (600) ← key fix: now loaded directly
 *   Tajawal-Bold.ttf     (700)
 * Download from: https://fonts.google.com/specimen/Tajawal
 */

import { useFonts } from 'expo-font'

/** Re-export useFonts hook configured for Tajawal — apps call this in root layout */
export function useTajawalFonts() {
  return useFonts({
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    'Tajawal-Regular':  require('../assets/fonts/Tajawal-Regular.ttf') as number,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    'Tajawal-Medium':   require('../assets/fonts/Tajawal-Medium.ttf') as number,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    'Tajawal-SemiBold': require('../assets/fonts/Tajawal-SemiBold.ttf') as number,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    'Tajawal-Bold':     require('../assets/fonts/Tajawal-Bold.ttf') as number,
  })
}

export interface TextStyleToken {
  fontFamily: string
  fontSize: number
  fontWeight: '400' | '500' | '600' | '700'
  lineHeight: number
}

/**
 * Typography scale — all sizes ≥16sp for body text (NFR-05.5, AC2).
 * Font families reference loaded Tajawal fonts.
 */
export const typography: Record<string, TextStyleToken> = {
  /** Standard body text — minimum 16sp */
  body: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 24,
  },
  /** Bold body text */
  bodyBold: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 24,
  },
  /** Large screen heading */
  heading1: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 36,
  },
  /** Section heading — SemiBold (600) as per design spec */
  heading2: {
    fontFamily: 'Tajawal-SemiBold',
    fontSize: 22,
    fontWeight: '600' as const,
    lineHeight: 30,
  },
  /** Caption / meta text */
  caption: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 18,
  },
  /** Label / button text — SemiBold (600) as per design spec */
  label: {
    fontFamily: 'Tajawal-SemiBold',
    fontSize: 14,
    fontWeight: '600' as const,
    lineHeight: 20,
  },
}
