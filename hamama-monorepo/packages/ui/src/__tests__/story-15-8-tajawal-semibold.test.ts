/**
 * Story 15-8: Tajawal SemiBold font weight fix — typography contract tests
 *
 * These tests assert that the corrected AppTheme typography tokens use the
 * exact font families specified by the Hamama UX design spec (UX-DR2):
 *   heading2 → Tajawal-SemiBold (600)  [was Tajawal_500Medium — bug]
 *   label    → Tajawal-SemiBold (600)  [was Tajawal_500Medium — bug]
 *   heading1 → Tajawal-Bold     (700)  [unchanged, was correct]
 *   body     → Tajawal-Regular  (400)  [unchanged, was correct]
 */

import { typography, AppTheme } from '../index'

describe('Story 15-8 — Tajawal SemiBold font-family fix', () => {
  describe('heading2 token', () => {
    it('uses Tajawal-SemiBold font family (weight 600)', () => {
      expect(typography.heading2.fontFamily).toBe('Tajawal-SemiBold')
    })
    it('has fontWeight 600', () => {
      expect(typography.heading2.fontWeight).toBe('600')
    })
    it('does NOT use Tajawal_500Medium (the bug)', () => {
      expect(typography.heading2.fontFamily).not.toBe('Tajawal_500Medium')
    })
  })

  describe('label token', () => {
    it('uses Tajawal-SemiBold font family (weight 600)', () => {
      expect(typography.label.fontFamily).toBe('Tajawal-SemiBold')
    })
    it('has fontWeight 600', () => {
      expect(typography.label.fontWeight).toBe('600')
    })
    it('does NOT use Tajawal_500Medium (the bug)', () => {
      expect(typography.label.fontFamily).not.toBe('Tajawal_500Medium')
    })
  })

  describe('heading1 token (unchanged)', () => {
    it('uses Tajawal-Bold font family (weight 700)', () => {
      expect(typography.heading1.fontFamily).toBe('Tajawal-Bold')
    })
    it('has fontWeight 700', () => {
      expect(typography.heading1.fontWeight).toBe('700')
    })
  })

  describe('body / bodyBold tokens (unchanged)', () => {
    it('body uses Tajawal-Regular (weight 400)', () => {
      expect(typography.body.fontFamily).toBe('Tajawal-Regular')
    })
    it('bodyBold uses Tajawal-Bold (weight 700)', () => {
      expect(typography.bodyBold.fontFamily).toBe('Tajawal-Bold')
    })
  })

  describe('AppTheme.typography surface', () => {
    it('AppTheme.typography.heading2.fontFamily is Tajawal-SemiBold', () => {
      expect(AppTheme.typography.heading2.fontFamily).toBe('Tajawal-SemiBold')
    })
    it('AppTheme.typography.label.fontFamily is Tajawal-SemiBold', () => {
      expect(AppTheme.typography.label.fontFamily).toBe('Tajawal-SemiBold')
    })
  })
})
