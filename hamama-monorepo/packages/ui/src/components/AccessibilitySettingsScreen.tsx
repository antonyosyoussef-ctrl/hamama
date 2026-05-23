/**
 * Hamama Design System — AccessibilitySettingsScreen
 * Story 10.1: In-App Accessibility Settings Screen
 * Story 10.5: Auto Dark Mode After Sunset
 *
 * Shared screen component used by customer, merchant, and driver apps (AC6).
 * Renders toggle rows and theme mode selection:
 *   - وضع المظهر   (Theme mode — Story 10.5 AC3)
 *   - تباين عالي   (High contrast — AC2)
 *   - نص أكبر      (Larger text — AC3)
 *   - تقليل الحركة (Reduce motion — AC4)
 *
 * Preferences are persisted via AccessibilityProvider / AsyncStorage (AC5).
 * RTL layout, 48dp touch targets, Arabic labels (NFR-05.1, NFR-05.3).
 */

import React from 'react'
import {
  View,
  Text,
  Switch,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native'
import { lightColors } from '../theme/colors'
import { highContrastColors } from '../theme/highContrastColors'
import { spacing } from '../theme/spacing'
import { minTouchTarget } from '../theme/a11y'
import { useAccessibilityPreferences } from '../context/AccessibilityContext'
import { LARGE_TEXT_SCALE, type ThemeMode } from '../theme/accessibility.types'

interface AccessibilitySettingsScreenProps {
  /** Called when the user taps the back button */
  onBack: () => void
}

/**
 * In-app accessibility settings screen.
 * Drop this component into each app's accessibility route screen.
 *
 * The screen reads and writes directly via `useAccessibilityPreferences`.
 * The caller only needs to provide `onBack` for navigation.
 */
export function AccessibilitySettingsScreen({ onBack }: AccessibilitySettingsScreenProps) {
  const { preferences, updatePreference } = useAccessibilityPreferences()

  const colors = preferences.highContrast ? highContrastColors : lightColors

  // Font size scale — applied to headings and labels when largeText is on (AC3)
  const scale = preferences.largeText ? LARGE_TEXT_SCALE : 1.0

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.container}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={onBack}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="رجوع"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={[styles.backArrow, { color: colors.text }]}>→</Text>
        </TouchableOpacity>
        <Text
          style={[
            styles.title,
            { color: colors.text, fontSize: Math.round(22 * scale) },
          ]}
          accessibilityRole="header"
        >
          إعدادات سهولة الاستخدام
        </Text>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      {/* Theme mode selection — Story 10.5 AC3 */}
      <ThemeModeRow
        value={preferences.themeMode}
        onChange={(v) => void updatePreference('themeMode', v)}
        colors={colors}
        scale={scale}
      />

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      {/* High contrast toggle — AC2 */}
      <SettingsRow
        label="تباين عالي"
        description="يعرض الألوان بتباين أعلى لتوافق معايير WCAG AA"
        value={preferences.highContrast}
        onToggle={(v) => void updatePreference('highContrast', v)}
        colors={colors}
        scale={scale}
      />

      <View style={[styles.separator, { backgroundColor: colors.border }]} />

      {/* Larger text toggle — AC3 */}
      <SettingsRow
        label="نص أكبر"
        description="يكبّر حجم النص الأساسي بمقدار 25%"
        value={preferences.largeText}
        onToggle={(v) => void updatePreference('largeText', v)}
        colors={colors}
        scale={scale}
      />

      <View style={[styles.separator, { backgroundColor: colors.border }]} />

      {/* Reduce motion toggle — AC4 */}
      <SettingsRow
        label="تقليل الحركة"
        description="يوقف الرسوم المتحركة ويستبدلها بمؤثرات ثابتة"
        value={preferences.reduceMotion}
        onToggle={(v) => void updatePreference('reduceMotion', v)}
        colors={colors}
        scale={scale}
      />

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <Text style={[styles.note, { color: colors.textSecondary, fontSize: Math.round(13 * scale) }]}>
        يتم حفظ هذه الإعدادات تلقائياً على جهازك.
      </Text>
    </ScrollView>
  )
}

// ─── Internal ThemeModeRow component ────────────────────────────────────────────

const THEME_OPTIONS: { value: ThemeMode; label: string; a11yLabel: string }[] = [
  { value: 'light', label: 'فاتح دايمًا', a11yLabel: 'فاتح دايمًا' },
  { value: 'dark',  label: 'داكن دايمًا', a11yLabel: 'داكن دايمًا' },
  { value: 'auto',  label: 'تلقائي',      a11yLabel: 'تلقائي — يتبع الشروق والغروب' },
]

interface ThemeModeRowProps {
  value: ThemeMode
  onChange: (value: ThemeMode) => void
  colors: typeof lightColors
  scale: number
}

function ThemeModeRow({ value, onChange, colors, scale }: ThemeModeRowProps) {
  return (
    <View style={styles.themeModeSection}>
      <Text
        style={[
          styles.rowLabel,
          { color: colors.text, fontSize: Math.round(16 * scale), paddingHorizontal: spacing.lg },
        ]}
      >
        وضع المظهر
      </Text>
      <Text
        style={[
          styles.rowDescription,
          { color: colors.textSecondary, fontSize: Math.round(13 * scale), paddingHorizontal: spacing.lg },
        ]}
      >
        اختر كيف يعرض التطبيق ألوانه
      </Text>
      <View style={styles.themeModeButtons}>
        {THEME_OPTIONS.map((option) => {
          const selected = value === option.value
          return (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.themeModeButton,
                {
                  backgroundColor: selected ? colors.primary : colors.surface,
                  borderColor: selected ? colors.primary : colors.border,
                },
              ]}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.a11yLabel}
              accessibilityState={{ checked: selected }}
            >
              <Text
                style={[
                  styles.themeModeButtonText,
                  {
                    color: selected ? colors.onPrimary : colors.text,
                    fontSize: Math.round(14 * scale),
                  },
                ]}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  )
}

// ─── Internal ToggleRow component ─────────────────────────────────────────────

interface SettingsRowProps {
  label: string
  description: string
  value: boolean
  onToggle: (value: boolean) => void
  colors: typeof lightColors
  scale: number
}

function SettingsRow({ label, description, value, onToggle, colors, scale }: SettingsRowProps) {
  return (
    <View style={styles.row} accessible accessibilityRole="none">
      <View style={styles.rowText}>
        <Text
          style={[
            styles.rowLabel,
            { color: colors.text, fontSize: Math.round(16 * scale) },
          ]}
        >
          {label}
        </Text>
        <Text
          style={[
            styles.rowDescription,
            { color: colors.textSecondary, fontSize: Math.round(13 * scale) },
          ]}
        >
          {description}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        accessibilityLabel={label}
        accessibilityRole="switch"
        accessibilityState={{ checked: value }}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor={value ? colors.onPrimary : colors.textSecondary}
        style={styles.switch}
      />
    </View>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  container: {
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  backButton: {
    width: minTouchTarget.width,
    height: minTouchTarget.height,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backArrow: {
    fontSize: 24,
    fontFamily: 'Tajawal_700Bold',
  },
  title: {
    flex: 1,
    fontFamily: 'Tajawal_700Bold',
    fontWeight: '700',
    textAlign: 'right',
  },
  divider: {
    height: 1,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
  },
  separator: {
    height: 1,
    marginHorizontal: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: minTouchTarget.height,
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
    alignItems: 'flex-end',
  },
  rowLabel: {
    fontFamily: 'Tajawal_500Medium',
    fontWeight: '500',
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  rowDescription: {
    fontFamily: 'Tajawal_400Regular',
    fontWeight: '400',
    textAlign: 'right',
    writingDirection: 'rtl',
    marginTop: 2,
  },
  switch: {
    flexShrink: 0,
  },
  note: {
    fontFamily: 'Tajawal_400Regular',
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  themeModeSection: {
    paddingVertical: spacing.md,
  },
  themeModeButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  themeModeButton: {
    flex: 1,
    minHeight: minTouchTarget.height,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1.5,
    paddingHorizontal: spacing.sm,
  },
  themeModeButtonText: {
    fontFamily: 'Tajawal_500Medium',
    fontWeight: '500',
    textAlign: 'center',
  },
})
