/**
 * Driver Profile Screen — Story 2.5 AC2 + Story 2.6 AC2 + Story 6.6 AC2 + Story 6.7 AC1
 *
 * Provides two-tap logout flow (Story 2.5).
 * Provides data deletion flow (Story 2.6 AC2) — حذف الحساب.
 * Shows Star Driver badge when driver tier is 'star' or 'vip' (Story 6.6 AC2).
 * Entry point for tier-progression screen مستواك كسائق (Story 6.7 AC1).
 *
 * NFR-02.7: Egypt PDPL Law 151/2020 compliance.
 * NFR-05.1: Arabic (ar-EG) as primary language.
 * NFR-05.3: Minimum touch target 48dp.
 */
import React, { useState, useEffect } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native'
import { useRouter } from 'expo-router'
import { getAuth, signOut } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { requestAccountDeletion, getDriverProfile } from '@hamama/api-client'
import type { DriverProfileResponse } from '@hamama/api-client'

const API_BASE = process.env['EXPO_PUBLIC_API_URL'] ?? 'http://localhost:3000/api/v1'

export default function DriverProfileScreen() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [deletionLoading, setDeletionLoading] = useState(false)
  const [profile, setProfile] = useState<DriverProfileResponse | null>(null)

  // Fetch driver profile (tier + badge) on mount — Story 6.6 AC2
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const auth = getAuth()
        const user = auth.currentUser
        if (!user) return
        const idToken = await user.getIdToken()
        const data = await getDriverProfile(idToken)
        setProfile(data)
      } catch {
        // Non-critical — profile badge is a bonus UI element; don't block the screen
      }
    }
    void fetchProfile()
  }, [])

  const handleLogout = () => {
    Alert.alert(
      'تسجيل الخروج',
      'هل أنت متأكد إنك عايز تخرج؟',
      [
        { text: 'مش دلوقتي', style: 'cancel' },
        { text: 'تسجيل الخروج', style: 'destructive', onPress: confirmLogout },
      ],
      { cancelable: true },
    )
  }

  const confirmLogout = async () => {
    setLoading(true)
    try {
      const auth = getAuth()
      const user = auth.currentUser
      if (user) {
        const idToken = await user.getIdToken()
        try {
          await fetch(`${API_BASE}/auth/logout`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${idToken}` },
          })
        } catch {
          // Server revocation failed — still sign out locally
        }
        await signOut(auth)
      }
      router.replace('/(auth)/register')
    } catch {
      Alert.alert('خطأ', 'مش قادر تسجل خروج دلوقتي — حاول تاني')
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteAccount = () => {
    Alert.alert(
      'حذف الحساب',
      'هتتحذف كل بياناتك خلال 72 ساعة — مش ممكن ترجع تاني',
      [
        { text: 'لأ، خليه', style: 'cancel' },
        { text: 'آه، احذف حسابي', style: 'destructive', onPress: confirmDeleteAccount },
      ],
      { cancelable: true },
    )
  }

  const confirmDeleteAccount = async () => {
    setDeletionLoading(true)
    try {
      const auth = getAuth()
      const user = auth.currentUser
      if (user) {
        const idToken = await user.getIdToken()
        await requestAccountDeletion(idToken)
        await signOut(auth)
      }
      router.replace('/(auth)/register')
    } catch {
      Alert.alert('خطأ', 'مش قادر يحذف الحساب دلوقتي — حاول تاني')
    } finally {
      setDeletionLoading(false)
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>الملف الشخصي</Text>
      <Text style={styles.subtitle}>إعدادات الحساب</Text>

      {/* Story 6.6 AC2 — Star Driver Badge */}
      {profile?.badge?.isVisible && (
        <View
          style={styles.badgeContainer}
          accessibilityRole="text"
          accessibilityLabel={`شارة ${profile.badge.label}`}
        >
          <Text style={styles.badgeStar}>⭐</Text>
          <Text style={styles.badgeLabel}>{profile.badge.label}</Text>
        </View>
      )}

      {/* Story 6.7 AC1 — Tier progression entry point */}
      <TouchableOpacity
        style={styles.tierProgressButton}
        onPress={() => router.push('/(home)/tier-progress')}
        accessibilityRole="button"
        accessibilityLabel="اعرف مستواك كسائق وشروط الترقية"
      >
        <Text style={styles.tierProgressButtonText}>مستواك كسائق</Text>
        <Text style={styles.tierProgressChevron}>‹</Text>
      </TouchableOpacity>

      <View style={styles.divider} />

      {/* Story 10.1: Accessibility Settings */}
      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => router.push('/(home)/accessibility')}
        accessibilityRole="button"
        accessibilityLabel="إعدادات سهولة الاستخدام"
      >
        <Text style={styles.menuItemText}>♿  إعدادات سهولة الاستخدام</Text>
        <Text style={styles.menuItemArrow}>‹</Text>
      </TouchableOpacity>

      <View style={styles.divider} />

      <TouchableOpacity
        style={[styles.logoutButton, loading && styles.logoutButtonDisabled]}
        onPress={handleLogout}
        disabled={loading || deletionLoading}
        accessibilityRole="button"
        accessibilityLabel="تسجيل الخروج من حساب السائق"
        accessibilityHint="سيظهر مربع تأكيد قبل تسجيل الخروج"
      >
        {loading ? (
          <ActivityIndicator color={colors.error} size="small" />
        ) : (
          <Text style={styles.logoutButtonText}>تسجيل الخروج</Text>
        )}
      </TouchableOpacity>

      {/* Story 2.6 AC2 — Data Deletion */}
      <View style={styles.deletionSection}>
        <Text style={styles.deletionSectionTitle}>منطقة الخطر</Text>
        <TouchableOpacity
          style={[styles.deleteButton, deletionLoading && styles.deleteButtonDisabled]}
          onPress={handleDeleteAccount}
          disabled={loading || deletionLoading}
          accessibilityRole="button"
          accessibilityLabel="حذف الحساب وجميع البيانات"
        >
          {deletionLoading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.deleteButtonText}>حذف الحساب</Text>
          )}
        </TouchableOpacity>
        <Text style={styles.deletionNote}>
          حقك في الخصوصية مكفول بقانون حماية البيانات المصري 151/2020.
          بياناتك هتتحذف خلال 72 ساعة.
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.lg,
  },
  // Story 6.6 AC2 — Star Driver Badge
  badgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    backgroundColor: '#FFF9E6',
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#F5C518',
    gap: spacing.xs,
  },
  badgeStar: {
    fontSize: 20,
  },
  badgeLabel: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#B7860B',
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginBottom: spacing.lg,
  },
  // Story 6.7 AC1 — Tier progression entry point
  tierProgressButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface ?? '#F9F9F9',
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
    minHeight: 56,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tierProgressButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
  },
  tierProgressChevron: {
    fontSize: 22,
    color: colors.textSecondary,
    transform: [{ rotate: '180deg' }],
  },
  logoutButton: {
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    borderWidth: 1,
    borderColor: colors.error,
    marginBottom: spacing.xl,
  },
  logoutButtonDisabled: { opacity: 0.6 },
  logoutButtonText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.error,
  },
  deletionSection: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.lg,
  },
  deletionSectionTitle: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.error,
    textAlign: 'right',
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  deleteButton: {
    backgroundColor: colors.error,
    borderRadius: 12,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    marginBottom: spacing.sm,
  },
  deleteButtonDisabled: { opacity: 0.6 },
  deleteButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  deletionNote: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    lineHeight: 18,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    minHeight: 48,
  },
  menuItemText: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.text,
    textAlign: 'right',
  },
  menuItemArrow: {
    fontSize: 20,
    color: colors.textSecondary,
    marginLeft: spacing.sm,
  },
})

