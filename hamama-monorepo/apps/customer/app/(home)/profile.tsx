/**
 * Customer Profile Screen — Story 2.5 AC2 + Story 2.6 AC2 + Story 7.5 AC1/AC2/AC6
 *
 * Provides two-tap logout flow (Story 2.5):
 *   Tap 1 — "تسجيل الخروج" button triggers Alert.alert confirmation dialog
 *   Tap 2 — User confirms → POST /api/v1/auth/logout (server token revocation)
 *            then firebase.auth().signOut() → navigate to /(auth)/login
 *
 * Provides data deletion flow (Story 2.6 AC2):
 *   Two-step confirmation → POST /api/v1/auth/delete-account → revoke + enqueue 72hr job
 *
 * Provides senior profile settings (Story 7.5):
 *   Toggle `أنا كبير سن` → saves isSenior flag.
 *   Trusted family phone field (AC2) — appears when senior is toggled on.
 *   Save → PATCH /api/v1/customers/me/profile with phone validation.
 *   Remove phone → sends null for trustedContactPhone (AC6).
 *
 * UX-DR22: single-action-per-screen pattern.
 * NFR-02.7: Egypt PDPL Law 151/2020 — user right to data deletion.
 * NFR-05.1: Arabic (ar-EG) as primary language.
 * NFR-05.3: Minimum touch target 48dp.
 */
import React, { useState } from 'react'
import {
  View,
  Text,
  TextInput,
  Switch,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native'
import { useRouter } from 'expo-router'
import { getAuth, signOut } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { requestAccountDeletion } from '@hamama/api-client'
import { useHamamaPlus } from '../../hooks/useHamamaPlus'

const API_BASE = process.env['EXPO_PUBLIC_API_URL'] ?? 'http://localhost:3000/api/v1'

export default function CustomerProfileScreen() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [deletionLoading, setDeletionLoading] = useState(false)

  // Story 7.5: Senior profile state (defaults — would ideally be hydrated from API)
  const [isSenior, setIsSenior] = useState(false)
  const [trustedPhone, setTrustedPhone] = useState('')
  const [seniorSaveLoading, setSeniorSaveLoading] = useState(false)

  // Story 11.1: Hamama Plus subscription badge (AC2)
  const { subscription: plusSub } = useHamamaPlus()

  /**
   * Story 7.5: Save senior profile settings.
   * Validates Egyptian mobile format if a trusted phone is provided.
   * Sends PATCH /api/v1/customers/me/profile.
   */
  const handleSaveSeniorProfile = async (removeTrustedPhone = false) => {
    const phoneToSend = removeTrustedPhone ? null : trustedPhone.trim() || undefined

    // Client-side validation: Egyptian mobile (01x 8 digits) — mirrors backend Matches()
    if (phoneToSend && !/^01[0125][0-9]{8}$/.test(phoneToSend)) {
      Alert.alert('رقم غلط', 'لازم يكون رقم موبايل مصري صح (مثال: 01012345678)')
      return
    }

    setSeniorSaveLoading(true)
    try {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) return
      const idToken = await user.getIdToken()

      const response = await fetch(`${API_BASE}/customers/me/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          isSenior,
          ...(phoneToSend !== undefined ? { trustedContactPhone: phoneToSend } : {}),
        }),
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      if (removeTrustedPhone) {
        setTrustedPhone('')
      }

      Alert.alert('تم الحفظ', 'إعدادات الملف الشخصي اتحدثت')
    } catch {
      Alert.alert('خطأ', 'مش قادر يحفظ الإعدادات دلوقتي — حاول تاني')
    } finally {
      setSeniorSaveLoading(false)
    }
  }

  /**
   * Two-tap logout flow (AC2 Story 2.5):
   *  Tap 1: Show confirmation dialog
   *  Tap 2 (confirm): Revoke server-side tokens → sign out locally → navigate to login
   */
  const handleLogout = () => {
    Alert.alert(
      'تسجيل الخروج',
      'هل أنت متأكد إنك عايز تخرج؟',
      [
        {
          text: 'مش دلوقتي',
          style: 'cancel',
        },
        {
          text: 'تسجيل الخروج',
          style: 'destructive',
          onPress: confirmLogout,
        },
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
        // Get current ID token for server-side revocation
        const idToken = await user.getIdToken()

        // Revoke refresh tokens server-side (best-effort — non-blocking on failure)
        try {
          await fetch(`${API_BASE}/auth/logout`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${idToken}` },
          })
        } catch {
          // Server revocation failed — still sign out locally
        }

        // Sign out locally — clears local session token
        await signOut(auth)
      }

      // Navigate to login screen
      router.replace('/(auth)/login')
    } catch {
      Alert.alert('خطأ', 'مش قادر تسجل خروج دلوقتي — حاول تاني')
    } finally {
      setLoading(false)
    }
  }

  /**
   * Two-step data deletion flow (Story 2.6 AC2):
   *  Step 1: Warn user — data will be deleted in 72 hours, no reversal
   *  Step 2: Confirm → POST /api/v1/auth/delete-account → sign out locally
   */
  const handleDeleteAccount = () => {
    Alert.alert(
      'حذف الحساب',
      'هتتحذف كل بياناتك خلال 72 ساعة — مش ممكن ترجع تاني',
      [
        {
          text: 'لأ، خليه',
          style: 'cancel',
        },
        {
          text: 'آه، احذف حسابي',
          style: 'destructive',
          onPress: confirmDeleteAccount,
        },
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

        // Request deletion (revokes Firebase tokens + creates DB record + enqueues 72hr job)
        await requestAccountDeletion(idToken)

        // Sign out locally — Firebase tokens already revoked server-side
        await signOut(auth)
      }

      // Navigate to register screen
      router.replace('/(auth)/register')
    } catch {
      Alert.alert('خطأ', 'مش قادر يحذف الحساب دلوقتي — حاول تاني')
    } finally {
      setDeletionLoading(false)
    }
  }

  return (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>الملف الشخصي</Text>
      {/* Story 11.1: Hamama Plus badge — AC2 */}
      {plusSub?.isActive && (
        <View style={styles.plusBadge} accessibilityRole="text" accessibilityLabel="مشترك في حمامة بلس">
          <Text style={styles.plusBadgeText}>حمامة بلس ✨</Text>
          {plusSub.expiresAt && (
            <Text style={styles.plusBadgeRenewal}>
              {plusSub.autoRenew ? 'يتجدد' : 'ينتهي'} في{' '}
              {new Date(plusSub.expiresAt).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })}
            </Text>
          )}
        </View>
      )}
      <Text style={styles.subtitle}>إعدادات الحساب</Text>

      <View style={styles.divider} />

      {/* Story 7.5: Senior Profile Settings — AC1/AC2/AC6 */}
      <View style={styles.seniorSection}>
        <Text style={styles.seniorSectionTitle}>إعدادات كبار السن</Text>

        {/* AC1: Senior toggle */}
        <View style={styles.seniorToggleRow}>
          <Switch
            value={isSenior}
            onValueChange={setIsSenior}
            accessibilityLabel="أنا كبير سن"
            accessibilityRole="switch"
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={isSenior ? '#fff' : colors.textSecondary}
          />
          <Text style={styles.seniorToggleLabel}>أنا كبير سن</Text>
        </View>

        {/* AC2: Trusted family phone — appears only when senior is on */}
        {isSenior && (
          <View style={styles.trustedPhoneContainer}>
            <Text style={styles.trustedPhoneLabel}>رقم موبايل فرد من الأسرة</Text>
            <TextInput
              style={styles.trustedPhoneInput}
              value={trustedPhone}
              onChangeText={setTrustedPhone}
              placeholder="01012345678"
              placeholderTextColor={colors.textSecondary}
              keyboardType="phone-pad"
              maxLength={11}
              textAlign="right"
              accessibilityLabel="رقم موبايل فرد من الأسرة"
              accessibilityHint="سيتلقى إشعاراً عند وصول طلبك"
            />
            {/* AC6: Remove trusted phone */}
            {trustedPhone.length > 0 && (
              <TouchableOpacity
                style={styles.removeTrustedPhoneButton}
                onPress={() => handleSaveSeniorProfile(true)}
                disabled={seniorSaveLoading}
                accessibilityRole="button"
                accessibilityLabel="إزالة رقم الأسرة المحفوظ"
              >
                <Text style={styles.removeTrustedPhoneText}>إزالة الرقم</Text>
              </TouchableOpacity>
            )}
            {/* AC6: Consent copy */}
            <Text style={styles.trustedPhoneConsent}>
              بحفظك لهذا الرقم، بتوافق على إرسال رسالة SMS لفرد الأسرة ده عند توصيل طلبك.
              ممكن تشيل الرقم ده في أي وقت.
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.seniorSaveButton, seniorSaveLoading && styles.seniorSaveButtonDisabled]}
          onPress={() => handleSaveSeniorProfile()}
          disabled={seniorSaveLoading}
          accessibilityRole="button"
          accessibilityLabel="حفظ إعدادات كبار السن"
        >
          {seniorSaveLoading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.seniorSaveButtonText}>حفظ الإعدادات</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.divider} />

      {/* Story 7.3: Referral Program Link */}
      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => router.push('/(profile)/referral' as never)}
        accessibilityRole="button"
        accessibilityLabel="دعوة الأصدقاء وكسب مكافآت"
      >
        <Text style={styles.menuItemIcon}>🕊️</Text>
        <Text style={styles.menuItemText}>ادعو صحابك واكسب</Text>
        <Text style={styles.menuItemArrow}>←</Text>
      </TouchableOpacity>

      {/* Story 11.1: Hamama Plus Subscription Link */}
      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => router.push('/(profile)/hamama-plus' as never)}
        accessibilityRole="button"
        accessibilityLabel="حمامة بلس — الاشتراك الشهري"
      >
        <Text style={styles.menuItemIcon}>✨</Text>
        <Text style={styles.menuItemText}>حمامة بلس ✨</Text>
        <Text style={styles.menuItemArrow}>←</Text>
      </TouchableOpacity>

      {/* Story 11.2: Scheduled & Recurring Orders — AC7 */}
      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => router.push('/(profile)/recurring-orders' as never)}
        accessibilityRole="button"
        accessibilityLabel="الطلبات المجدولة والمتكررة"
      >
        <Text style={styles.menuItemIcon}>🔄</Text>
        <Text style={styles.menuItemText}>الطلبات المجدولة</Text>
        <Text style={styles.menuItemArrow}>←</Text>
      </TouchableOpacity>

      {/* Story 10.1: Accessibility Settings */}
      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => router.push('/(profile)/accessibility' as never)}
        accessibilityRole="button"
        accessibilityLabel="إعدادات سهولة الاستخدام"
      >
        <Text style={styles.menuItemIcon}>♿</Text>
        <Text style={styles.menuItemText}>إعدادات سهولة الاستخدام</Text>
        <Text style={styles.menuItemArrow}>←</Text>
      </TouchableOpacity>

      <View style={styles.divider} />

      <TouchableOpacity
        style={[styles.logoutButton, loading && styles.logoutButtonDisabled]}
        onPress={handleLogout}
        disabled={loading || deletionLoading}
        accessibilityRole="button"
        accessibilityLabel="تسجيل الخروج من حساب العميل"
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
          accessibilityHint="ستظهر رسالة تأكيد. البيانات ستُحذف خلال 72 ساعة"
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
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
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
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginBottom: spacing.lg,
  },
  plusBadge: {
    backgroundColor: '#fef3c7',
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  plusBadgeText: {
    fontSize: 15,
    fontFamily: 'Tajawal_700Bold',
    color: '#92400e',
  },
  plusBadgeRenewal: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: '#92400e',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    marginBottom: spacing.md,
    minHeight: 56,
  },
  menuItemIcon: {
    fontSize: 22,
    marginEnd: spacing.sm,
  },
  menuItemText: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.text,
    textAlign: 'right',
  },
  menuItemArrow: {
    fontSize: 18,
    color: colors.textSecondary,
    marginStart: spacing.xs,
  },
  logoutButton: {
    backgroundColor: '#FEF2F2', // Light error surface — not in HamamaColorPalette, inline for MVP
    borderRadius: 12,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    borderWidth: 1,
    borderColor: colors.error,
    marginBottom: spacing.xl,
  },
  logoutButtonDisabled: {
    opacity: 0.6,
  },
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
  deleteButtonDisabled: {
    opacity: 0.6,
  },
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
  // Story 7.5: Senior profile section styles
  seniorSection: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  seniorSectionTitle: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  seniorToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: spacing.sm,
    minHeight: 48,
  },
  seniorToggleLabel: {
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.text,
    marginStart: spacing.sm,
  },
  trustedPhoneContainer: {
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  trustedPhoneLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.xs,
  },
  trustedPhoneInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.text,
    minHeight: 48,
    backgroundColor: colors.background,
  },
  removeTrustedPhoneButton: {
    alignSelf: 'flex-end',
    marginTop: spacing.xs,
    paddingVertical: 4,
    minHeight: 32,
  },
  removeTrustedPhoneText: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.error,
  },
  trustedPhoneConsent: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    lineHeight: 18,
    marginTop: spacing.xs,
  },
  seniorSaveButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginTop: spacing.sm,
  },
  seniorSaveButtonDisabled: {
    opacity: 0.6,
  },
  seniorSaveButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
})

