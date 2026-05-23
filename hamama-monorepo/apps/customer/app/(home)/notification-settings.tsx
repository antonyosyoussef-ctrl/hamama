/**
 * NotificationSettingsScreen — Story 13-4: Notification Preferences Center
 *
 * Toggle list for all notification categories.
 * Critical categories (order_status, order_ready) are shown as always-on.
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
import { getAuth, onAuthStateChanged } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { getNotificationPreferences, updateNotificationPreferences } from '@hamama/api-client'
import type { NotificationCategory, NotificationPreferences } from '@hamama/shared-types'
import { CRITICAL_CATEGORIES } from '@hamama/shared-types'

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  order_status: 'حالة الطلب',
  order_ready: 'الطلب وصل',
  promotions: 'عروض وخصومات',
  loyalty_points: 'نقاط بويانتز',
  merchant_news: 'متاجر جديدة قريبك',
  survey: 'استطلاعات الرأي',
  merchant_orders: 'طلبات جديدة',
  merchant_payout: 'تحويلات المبالغ',
  driver_pickup: 'طلبات استلام',
}

const CATEGORY_GROUPS: { title: string; categories: NotificationCategory[] }[] = [
  {
    title: 'تحديثات الطلبات',
    categories: ['order_status', 'order_ready'],
  },
  {
    title: 'العروض والمزايا',
    categories: ['promotions', 'loyalty_points', 'merchant_news', 'survey'],
  },
]

async function getCurrentIdToken(): Promise<string> {
  const auth = getAuth()
  if (auth.currentUser) return auth.currentUser.getIdToken()

  return new Promise((resolve, reject) => {
    let unsubscribe: (() => void) | undefined
    const timeout = setTimeout(() => {
      unsubscribe?.()
      reject(new Error('No session'))
    }, 3000)

    unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) return
      clearTimeout(timeout)
      unsubscribe?.()
      void user.getIdToken().then(resolve, reject)
    })
  })
}

export default function NotificationSettingsScreen() {
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const idToken = await getCurrentIdToken()
      const data = await getNotificationPreferences(idToken)
      setPrefs(data.preferences)
    } catch {
      setError('تعذر تحميل الإعدادات')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const handleToggle = async (category: NotificationCategory, value: boolean) => {
    if (CRITICAL_CATEGORIES.includes(category)) return // cannot toggle critical
    if (!prefs) return

    const updated = { ...prefs, [category]: value }
    setPrefs(updated)
    setIsSaving(true)
    try {
      const idToken = await getCurrentIdToken()
      const result = await updateNotificationPreferences(idToken, { preferences: { [category]: value } })
      setPrefs(result.preferences)
    } catch {
      // Revert on error
      setPrefs(prefs)
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    )
  }

  if (error || !prefs) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{error ?? 'خطأ غير متوقع'}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={load} accessibilityRole="button">
          <Text style={styles.retryBtnText}>إعادة المحاولة</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <Text style={styles.pageTitle}>الإشعارات</Text>
      <Text style={styles.pageSubtitle}>التفضيلات المُشار إليها بـ "دائماً" لا يمكن إيقافها</Text>

      {CATEGORY_GROUPS.map((group) => (
        <View key={group.title} style={styles.group}>
          <Text style={styles.groupTitle}>{group.title}</Text>
          {group.categories.map((cat) => {
            const isCritical = CRITICAL_CATEGORIES.includes(cat)
            const isEnabled = prefs[cat]
            return (
              <View key={cat} style={styles.row}>
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>{CATEGORY_LABELS[cat]}</Text>
                  {isCritical && <Text style={styles.criticalBadge}>دائماً</Text>}
                </View>
                <Switch
                  value={isEnabled}
                  disabled={isCritical || isSaving}
                  onValueChange={(v) => handleToggle(cat, v)}
                  trackColor={{ true: colors.primary, false: colors.outline ?? '#CCC' }}
                  thumbColor={isEnabled ? '#FFFFFF' : '#F4F3F4'}
                  accessibilityLabel={CATEGORY_LABELS[cat]}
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
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xl * 2 },
  pageTitle: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 22,
    color: colors.text ?? '#111',
    textAlign: 'right',
    marginBottom: 4,
  },
  pageSubtitle: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 12,
    color: colors.textSecondary ?? '#666',
    textAlign: 'right',
    marginBottom: spacing.lg,
  },
  group: { marginBottom: spacing.lg },
  groupTitle: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 15,
    color: colors.primary,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.outline ?? '#EEE',
  },
  rowText: { flexDirection: 'row-reverse', alignItems: 'center', gap: spacing.xs },
  rowLabel: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 14,
    color: colors.text ?? '#111',
  },
  criticalBadge: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 10,
    color: colors.textSecondary ?? '#999',
    borderWidth: 1,
    borderColor: colors.outline ?? '#DDD',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  errorText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 14,
    color: colors.error ?? '#C0392B',
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  retryBtn: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: 8,
  },
  retryBtnText: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 14,
    color: '#FFFFFF',
  },
})
