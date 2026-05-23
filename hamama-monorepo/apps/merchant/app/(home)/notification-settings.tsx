/**
 * MerchantNotificationSettingsScreen — Story 13-4: Notification Preferences Center
 *
 * Toggle list for merchant-relevant notification categories.
 * Critical merchant categories (merchant_orders) are shown as always-on.
 */
import React, { useState, useEffect, useCallback } from 'react'
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { getNotificationPreferences, updateNotificationPreferences } from '@hamama/api-client'
import type { NotificationCategory, NotificationPreferences } from '@hamama/shared-types'
import { CRITICAL_CATEGORIES } from '@hamama/shared-types'

const MERCHANT_CATEGORY_LABELS: Partial<Record<NotificationCategory, string>> = {
  merchant_orders: 'طلبات جديدة',
  merchant_payout: 'تحويلات المبالغ',
  promotions: 'عروض وخصومات',
}

const MERCHANT_GROUPS: { title: string; categories: NotificationCategory[] }[] = [
  {
    title: 'إدارة الطلبات',
    categories: ['merchant_orders', 'merchant_payout'],
  },
  {
    title: 'التسويق',
    categories: ['promotions'],
  },
]

const MERCHANT_CATEGORIES = MERCHANT_GROUPS.flatMap((g) => g.categories)

export default function MerchantNotificationSettingsScreen() {
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadPrefs = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)
      const auth = getAuth()
      const idToken = await auth.currentUser?.getIdToken()
      if (!idToken) throw new Error('Not authenticated')
      const res = await getNotificationPreferences(idToken)
      setPrefs(res.data)
    } catch {
      setError('تعذر تحميل الإعدادات')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadPrefs()
  }, [loadPrefs])

  const handleToggle = useCallback(
    async (category: NotificationCategory, value: boolean) => {
      if ((CRITICAL_CATEGORIES as NotificationCategory[]).includes(category)) return
      if (!prefs) return
      const updated = { ...prefs, [category]: value }
      setPrefs(updated)
      try {
        setIsSaving(true)
        const auth = getAuth()
        const idToken = await auth.currentUser?.getIdToken()
        if (!idToken) return
        const res = await updateNotificationPreferences(idToken, { [category]: value })
        setPrefs(res.data)
      } catch {
        // Revert on error
        setPrefs((prev) => (prev ? { ...prev, [category]: !value } : prev))
      } finally {
        setIsSaving(false)
      }
    },
    [prefs],
  )

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    )
  }

  if (error || !prefs) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error ?? 'حدث خطأ'}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => void loadPrefs()}>
          <Text style={styles.retryText}>إعادة المحاولة</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>إشعارات التاجر</Text>
        {isSaving && <ActivityIndicator size="small" color={colors.primary} />}
      </View>

      {MERCHANT_GROUPS.map((group) => (
        <View key={group.title} style={styles.group}>
          <Text style={styles.groupTitle}>{group.title}</Text>
          {group.categories.map((category) => {
            const isCritical = (CRITICAL_CATEGORIES as NotificationCategory[]).includes(category)
            return (
              <View key={category} style={styles.row}>
                <View style={styles.rowInfo}>
                  <Text style={styles.rowLabel}>
                    {MERCHANT_CATEGORY_LABELS[category] ?? category}
                  </Text>
                  {isCritical && (
                    <View style={styles.criticalBadge}>
                      <Text style={styles.criticalText}>دائماً</Text>
                    </View>
                  )}
                </View>
                <Switch
                  value={isCritical ? true : (prefs[category] ?? false)}
                  onValueChange={(v) => void handleToggle(category, v)}
                  disabled={isCritical}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor={colors.white ?? '#fff'}
                />
              </View>
            )
          })}
        </View>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xl },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  title: { fontSize: 20, fontWeight: '700', fontFamily: 'Tajawal-Bold', color: colors.text },
  group: {
    backgroundColor: colors.card ?? '#fff',
    borderRadius: 12,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  groupTitle: {
    fontSize: 13,
    fontFamily: 'Tajawal-Medium',
    color: colors.textSecondary,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  rowInfo: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  rowLabel: { fontSize: 15, fontFamily: 'Tajawal-Regular', color: colors.text },
  criticalBadge: {
    backgroundColor: colors.primary + '22',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  criticalText: { fontSize: 10, color: colors.primary, fontFamily: 'Tajawal-Medium' },
  errorText: { color: colors.error ?? 'red', marginBottom: spacing.md, textAlign: 'center' },
  retryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: 8,
  },
  retryText: { color: '#fff', fontFamily: 'Tajawal-Medium' },
})
