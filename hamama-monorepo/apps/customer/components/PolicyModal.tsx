/**
 * PolicyModal — Story 15-7 (AC2)
 *
 * Full-screen bottom sheet showing the complete policy body text.
 * Opened via "اقرأ المزيد" from order confirmation screen.
 * RTL layout, Tajawal font.
 */
import React from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ScrollView,
  I18nManager,
  SafeAreaView,
} from 'react-native'
import { lightColors as colors, spacing } from '@hamama/ui'
import type { PolicyContent } from '../hooks/usePolicyContent'

I18nManager.forceRTL(true)

interface PolicyModalProps {
  visible: boolean
  policy: PolicyContent | null
  onClose: () => void
}

export function PolicyModal({ visible, policy, onClose }: PolicyModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
      accessible
      accessibilityViewIsModal
    >
      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>
            {policy?.title ?? 'سياسة الفشل في التوصيل'}
          </Text>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="إغلاق"
          >
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Version badge */}
        {policy?.version && (
          <View style={styles.versionBadge}>
            <Text style={styles.versionText}>الإصدار: {policy.version}</Text>
          </View>
        )}

        {/* Full policy body */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator
        >
          {policy ? (
            <Text style={styles.bodyText}>{policy.bodyAr}</Text>
          ) : (
            <Text style={styles.errorText}>تعذّر تحميل نص السياسة</Text>
          )}
        </ScrollView>

        {/* Close CTA */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="إغلاق"
          >
            <Text style={styles.closeBtnText}>إغلاق</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background ?? '#fff',
  },
  header: {
    flexDirection: I18nManager.isRTL ? 'row' : 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border ?? '#e5e7eb',
  },
  title: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 18,
    color: colors.textPrimary ?? '#1f2937',
    flex: 1,
    textAlign: I18nManager.isRTL ? 'right' : 'left',
  },
  closeButton: {
    padding: 8,
    marginStart: 12,
  },
  closeButtonText: {
    fontSize: 18,
    color: colors.textSecondary ?? '#6b7280',
  },
  versionBadge: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    alignSelf: I18nManager.isRTL ? 'flex-start' : 'flex-end',
    backgroundColor: '#f3f4f6',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  versionText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 11,
    color: colors.textSecondary ?? '#6b7280',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    paddingBottom: spacing.xl,
  },
  bodyText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 15,
    color: colors.textPrimary ?? '#1f2937',
    lineHeight: 26,
    textAlign: I18nManager.isRTL ? 'right' : 'left',
    writingDirection: 'rtl',
  },
  errorText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 14,
    color: '#dc2626',
    textAlign: 'center',
  },
  footer: {
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border ?? '#e5e7eb',
  },
  closeBtn: {
    backgroundColor: colors.terracottaGold ?? '#c2410c',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  closeBtnText: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 16,
    color: '#fff',
  },
})
