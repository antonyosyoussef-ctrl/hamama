/**
 * MerchantConsentScreen — Deferred from Story 2.6
 *
 * Shown to merchant users on first login before they access the app.
 * Displays explicit informed consent per Egypt's PDPL Law No. 151/2020.
 *
 * UX Decision: Show before pending-approval or home screen.
 * Merchants are onboarded by admin, so this screen replaces the registration-flow
 * consent that customer/driver apps display after OTP verification.
 *
 * After consent:
 *  - If merchant is active → navigate to /(home)
 *  - If merchant is inactive → navigate to /(auth)/pending-approval
 *
 * NFR-02.7: Egypt Data Protection Law 151/2020 compliance.
 * NFR-05.1: Arabic (ar-EG) as primary language.
 * NFR-05.3: Minimum touch target 48dp.
 */
import React, { useState } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Linking,
  Alert,
} from 'react-native'
import { useRouter } from 'expo-router'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { recordConsent } from '@hamama/api-client'
import { getMerchantStatus } from '../../lib/orders-api'

const PRIVACY_POLICY_URL = 'https://hamama.app/privacy'

export default function MerchantConsentScreen() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleConsent = async () => {
    setLoading(true)
    try {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) {
        Alert.alert('خطأ', 'انتهت جلستك — سجّل دخولك مرة تانية')
        router.replace('/(auth)/login')
        return
      }

      const idToken = await user.getIdToken()

      // Record PDPL consent on server
      await recordConsent(idToken)

      // Determine next screen based on activation status
      const status = await getMerchantStatus()
      if (status.isActive) {
        router.replace('/(home)' as Parameters<typeof router.replace>[0])
      } else {
        router.replace('/(auth)/pending-approval' as Parameters<typeof router.replace>[0])
      }
    } catch {
      Alert.alert('خطأ', 'حصل خطأ — حاول مرة أخرى')
    } finally {
      setLoading(false)
    }
  }

  const handleOpenPrivacyPolicy = () => {
    Linking.openURL(PRIVACY_POLICY_URL).catch(() => {
      Alert.alert('خطأ', 'مش قادر يفتح الرابط دلوقتي')
    })
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Text style={styles.title}>بياناتك — وازعة عليك</Text>
        <Text style={styles.subtitle}>
          عشان تستخدم حمامة للتجار، محتاجين موافقتك على جمع واستخدام بياناتك
          وفقاً لقانون حماية البيانات الشخصية المصري رقم 151/2020
        </Text>

        {/* Data collected section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>البيانات اللي بنجمعها</Text>
          <DataItem icon="📱" label="رقم الموبايل" desc="عشان تسجل وتتواصل معاك" />
          <DataItem icon="🏪" label="بيانات المحل" desc="الاسم والموقع والمنتجات" />
          <DataItem icon="📦" label="الأوردرات" desc="عشان تدير طلباتك وأرباحك" />
          <DataItem icon="💰" label="بيانات المدفوعات" desc="للمدفوعات الفورية والكاشاوت" />
        </View>

        {/* How it's used section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>بنستخدمها فين؟</Text>
          <Text style={styles.bodyText}>
            • إدارة أوردراتك وإشعارات الطلبات الجديدة{'\n'}
            • حساب أرباحك ومدفوعاتك الفورية{'\n'}
            • تحسين ظهور محلك للعملاء في الحي{'\n'}
            • الكشف عن الاحتيال وحماية حسابك{'\n'}
          </Text>
          <Text style={styles.bodyText}>
            بياناتك بتتشارك بس مع العملاء اللي بيطلبوا منك والسائقين المسؤولين
            عن التوصيل. مش بنبيع بياناتك لطرف تاني.
          </Text>
        </View>

        {/* Privacy policy link */}
        <TouchableOpacity
          onPress={handleOpenPrivacyPolicy}
          accessibilityRole="link"
          accessibilityLabel="اقرأ سياسة الخصوصية الكاملة"
        >
          <Text style={styles.privacyLink}>اقرأ سياسة الخصوصية الكاملة ←</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Consent button — explicit affirmative action (no pre-ticked checkbox) */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.consentButton, loading && styles.consentButtonDisabled]}
          onPress={handleConsent}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="أوافق وأكمل التسجيل"
          accessibilityState={{ disabled: loading }}
          testID="consent-button"
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.consentButtonText}>أوافق وأكمل التسجيل</Text>
          )}
        </TouchableOpacity>

        <Text style={styles.footerNote}>
          بالموافقة، بتقبل جمع واستخدام بياناتك وفق القانون المصري 151/2020
        </Text>
      </View>
    </View>
  )
}

// ── DataItem helper ───────────────────────────────────────────────────────────

function DataItem({ icon, label, desc }: { icon: string; label: string; desc: string }) {
  return (
    <View style={styles.dataItem}>
      <Text style={styles.dataIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {icon}
      </Text>
      <View style={styles.dataText}>
        <Text style={styles.dataLabel}>{label}</Text>
        <Text style={styles.dataDesc}>{desc}</Text>
      </View>
    </View>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingTop: spacing.xl * 2,
  },
  title: {
    fontSize: 26,
    fontFamily: 'Tajawal_700Bold',
    color: colors.textPrimary,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    lineHeight: 24,
    marginBottom: spacing.xl,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: 'Tajawal_700Bold',
    color: colors.textPrimary,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  dataItem: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  dataIcon: {
    fontSize: 22,
    lineHeight: 28,
  },
  dataText: {
    flex: 1,
  },
  dataLabel: {
    fontSize: 15,
    fontFamily: 'Tajawal_700Bold',
    color: colors.textPrimary,
    textAlign: 'right',
  },
  dataDesc: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
  },
  bodyText: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    lineHeight: 22,
    marginBottom: spacing.sm,
  },
  privacyLink: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.primary,
    textAlign: 'right',
    textDecorationLine: 'underline',
    marginBottom: spacing.xl,
    padding: spacing.xs,
  },
  footer: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  consentButton: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  consentButtonDisabled: {
    opacity: 0.6,
  },
  consentButtonText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  footerNote: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
})
