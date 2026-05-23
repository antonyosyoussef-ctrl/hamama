/**
 * ConsentScreen — Story 2.6 AC1 (Driver App)
 *
 * Shown to new drivers after OTP registration before identity verification.
 * Displays explicit informed consent per Egypt's PDPL Law No. 151/2020.
 *
 * After consent: navigate to /(verification)/verify-identity
 *
 * NFR-02.7: Egypt Data Protection Law 151/2020 compliance.
 * NFR-05.1: Arabic (ar-EG) as primary language.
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

const PRIVACY_POLICY_URL = 'https://hamama.app/privacy'

export default function DriverConsentScreen() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleConsent = async () => {
    setLoading(true)
    try {
      const auth = getAuth()
      const user = auth.currentUser
      if (!user) {
        Alert.alert('خطأ', 'انتهت جلستك — سجّل مرة تانية')
        router.replace('/(auth)/register')
        return
      }

      const idToken = await user.getIdToken()
      await recordConsent(idToken)

      // Driver goes to identity verification next
      router.replace('/(verification)/verify-identity')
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
        <Text style={styles.title}>بياناتك — وازعة عليك</Text>
        <Text style={styles.subtitle}>
          عشان تشتغل كسائق على حمامة، محتاجين موافقتك على جمع واستخدام بياناتك
          وفقاً لقانون حماية البيانات الشخصية المصري رقم 151/2020
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>البيانات اللي بنجمعها</Text>
          <DataItem icon="📱" label="رقم الموبايل" desc="للتسجيل والتواصل معاك" />
          <DataItem icon="📍" label="الموقع الجغرافي اللحظي" desc="لتوجيهك لنقاط الالتقاط والتسليم" />
          <DataItem icon="🪪" label="البطاقة الشخصية والسيلفي" desc="للتحقق من الهوية وضمان الأمان" />
          <DataItem icon="💰" label="بيانات المدفوعات" desc="للمحاسبة والسحب الفوري" />
          <DataItem icon="⭐" label="تقييمات الأداء" desc="لتطوير مستواك كسائق" />
        </View>

        <TouchableOpacity
          onPress={handleOpenPrivacyPolicy}
          accessibilityRole="link"
          accessibilityLabel="اقرأ سياسة الخصوصية الكاملة"
        >
          <Text style={styles.privacyLink}>اقرأ سياسة الخصوصية الكاملة ←</Text>
        </TouchableOpacity>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.consentButton, loading && styles.consentButtonDisabled]}
          onPress={handleConsent}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="أوافق وأكمل التسجيل"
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

function DataItem({ icon, label, desc }: { icon: string; label: string; desc: string }) {
  return (
    <View style={styles.dataItem}>
      <Text style={styles.dataIcon}>{icon}</Text>
      <View style={styles.dataText}>
        <Text style={styles.dataLabel}>{label}</Text>
        <Text style={styles.dataDesc}>{desc}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  scrollContent: { padding: spacing.lg, paddingTop: spacing.xl * 2 },
  title: {
    fontSize: 28,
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
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: 'Tajawal_700Bold',
    color: colors.textPrimary,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  dataItem: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  dataIcon: { fontSize: 20, marginTop: 2 },
  dataText: { flex: 1 },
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
  consentButtonDisabled: { opacity: 0.6 },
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
