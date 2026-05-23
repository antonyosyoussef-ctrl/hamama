/**
 * CategoryChips — Story 3.3 AC4
 *
 * Horizontal scrollable row of product category chips.
 * Each chip navigates to the category browsing screen.
 *
 * NFR-05.3: Minimum touch target 48dp.
 * NFR-05.1: Full Arabic (ar-EG), RTL.
 */
import React from 'react'
import { ScrollView, TouchableOpacity, Text, StyleSheet } from 'react-native'
import { lightColors as colors, spacing } from '@hamama/ui'

interface Category {
  key: string
  icon: string
  label: string
}

const CATEGORIES: Category[] = [
  { key: 'dairy', icon: '🥛', label: 'ألبان' },
  { key: 'grocery', icon: '🧺', label: 'بقالة' },
  { key: 'pharmacy', icon: '💊', label: 'صيدلية' },
  { key: 'produce', icon: '🥦', label: 'خضار' },
  { key: 'meals', icon: '🍽️', label: 'أكل' },
]

interface CategoryChipsProps {
  onPress: (categoryKey: string) => void
}

export function CategoryChips({ onPress }: CategoryChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
      accessibilityRole="tablist"
    >
      {CATEGORIES.map((cat) => (
        <TouchableOpacity
          key={cat.key}
          style={styles.chip}
          onPress={() => onPress(cat.key)}
          accessibilityRole="tab"
          accessibilityLabel={cat.label}
        >
          <Text style={styles.icon}>{cat.icon}</Text>
          <Text style={styles.label}>{cat.label}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    minHeight: 48,
    minWidth: 48,
    gap: spacing.xs,
  },
  icon: {
    fontSize: 18,
  },
  label: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: colors.text,
  },
})
