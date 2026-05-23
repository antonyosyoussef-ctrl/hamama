/**
 * VerificationPendingScreen — Story 2.3: Driver Identity Verification Upload
 *
 * Final screen after successful document upload.
 * Displays the waiting message per AC2.
 *
 * AC2: "they see a waiting screen:
 *       'شكراً! بنراجع بياناتك — هنبعتلك إشعار لما حساب السائق يتفعّل'"
 * AC2: "they cannot accept orders until admin sets `is_verified: true`"
 * NFR-05.1: Arabic (ar-EG).
 */
import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { lightColors as colors, spacing } from '@hamama/ui'

export default function VerificationPendingScreen() {
  return (
    <View style={styles.container}>
      {/* Success illustration */}
      <Text style={styles.icon}>✅</Text>

      {/* AC2 waiting message — exact wording from epics */}
      <Text style={styles.title}>شكراً!</Text>
      <Text style={styles.message}>
        بنراجع بياناتك{'\n'}هنبعتلك إشعار لما حساب السائق يتفعّل
      </Text>

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>إيه اللي بيحصل دلوقتي؟</Text>
        <Text style={styles.infoItem}>🔍 هيعمل مراجعة لبطاقتك وسيلفيك</Text>
        <Text style={styles.infoItem}>⏱️ المراجعة بتاخد من 24 لـ 48 ساعة</Text>
        <Text style={styles.infoItem}>📲 هتجيلك notification لما يتفعّل حسابك</Text>
      </View>

      <Text style={styles.footer}>فريق حمامة بيستناك! 🕊️</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  icon: {
    fontSize: 80,
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 32,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  message: {
    fontSize: 18,
    fontFamily: 'Tajawal_500Medium',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 30,
    marginBottom: spacing.xl,
  },
  infoCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    gap: spacing.md,
  },
  infoTitle: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  infoItem: {
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    lineHeight: 24,
  },
  footer: {
    fontSize: 16,
    fontFamily: 'Tajawal_500Medium',
    color: colors.primary,
    textAlign: 'center',
  },
})
