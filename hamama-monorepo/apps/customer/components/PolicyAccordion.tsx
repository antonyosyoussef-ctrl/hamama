/**
 * PolicyAccordion — Story 15-7 (AC1)
 *
 * Collapsed by default; expands to show full policy body text.
 * Fetches the policy from the API via usePolicyContent hook.
 * Renders markdown-formatted Arabic policy body (using react-native-markdown-display
 * if available, otherwise falls back to plain Text).
 * Shows "آخر تحديث: {date}" when rendered from offline cache (AC5).
 *
 * RTL layout, Tajawal font, follows UX-DR22.
 */
import React, { useState, useCallback } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  I18nManager,
} from 'react-native'
import { lightColors as colors, spacing } from '@hamama/ui'
import { usePolicyContent } from '../hooks/usePolicyContent'

I18nManager.forceRTL(true)

interface PolicyAccordionProps {
  policyKey?: string
}

export function PolicyAccordion({ policyKey = 'failed_delivery_policy' }: PolicyAccordionProps) {
  const [expanded, setExpanded] = useState(false)
  const { policy, isLoading, isError, fromCache, cachedAt } = usePolicyContent(policyKey)

  const toggle = useCallback(() => setExpanded((v) => !v), [])

  const formattedCacheDate = cachedAt
    ? new Date(cachedAt).toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="button"
      accessibilityLabel="سياسة الفشل في التوصيل"
      accessibilityHint={expanded ? 'اضغط لإخفاء السياسة' : 'اضغط لعرض السياسة'}
    >
      {/* Header row — always visible */}
      <TouchableOpacity
        style={styles.header}
        onPress={toggle}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel="سياسة الفشل في التوصيل ⓘ"
      >
        <View style={styles.headerLeft}>
          <Text style={styles.headerIcon}>ⓘ</Text>
          <Text style={styles.headerTitle}>
            {policy?.title ?? 'سياسة الفشل في التوصيل'}
          </Text>
        </View>
        <Text style={styles.chevron}>{expanded ? '▲' : '▼'}</Text>
      </TouchableOpacity>

      {/* Expanded body */}
      {expanded && (
        <View style={styles.body}>
          {isLoading && !policy ? (
            <ActivityIndicator
              size="small"
              color={colors.terracottaGold}
              accessibilityLabel="جاري تحميل السياسة"
            />
          ) : isError && !policy ? (
            <Text style={styles.errorText}>
              تعذّر تحميل السياسة — تأكد من الاتصال بالإنترنت
            </Text>
          ) : policy ? (
            <>
              {/* AC5: offline cache indicator */}
              {fromCache && formattedCacheDate && (
                <View style={styles.cacheNotice}>
                  <Text style={styles.cacheNoticeText}>
                    آخر تحديث: {formattedCacheDate}
                  </Text>
                </View>
              )}
              <ScrollView
                style={styles.bodyScroll}
                nestedScrollEnabled
                showsVerticalScrollIndicator
              >
                <Text style={styles.bodyText}>{policy.bodyAr}</Text>
                <Text style={styles.versionText}>الإصدار: {policy.version}</Text>
              </ScrollView>
            </>
          ) : null}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: colors.border ?? '#e5e7eb',
    borderRadius: 8,
    marginVertical: spacing.sm,
    overflow: 'hidden',
    backgroundColor: '#fafaf9',
  },
  header: {
    flexDirection: I18nManager.isRTL ? 'row' : 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  headerLeft: {
    flexDirection: I18nManager.isRTL ? 'row' : 'row-reverse',
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  headerIcon: {
    fontSize: 16,
    color: colors.terracottaGold ?? '#c2410c',
  },
  headerTitle: {
    fontFamily: 'Tajawal-SemiBold',
    fontSize: 14,
    color: colors.textPrimary ?? '#1f2937',
    flexShrink: 1,
    textAlign: I18nManager.isRTL ? 'right' : 'left',
  },
  chevron: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 12,
    color: colors.textSecondary ?? '#6b7280',
    marginStart: 8,
  },
  body: {
    borderTopWidth: 1,
    borderTopColor: colors.border ?? '#e5e7eb',
    padding: spacing.md,
  },
  bodyScroll: {
    maxHeight: 260,
  },
  bodyText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 13,
    color: colors.textPrimary ?? '#1f2937',
    lineHeight: 22,
    textAlign: I18nManager.isRTL ? 'right' : 'left',
    writingDirection: 'rtl',
  },
  versionText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 11,
    color: colors.textSecondary ?? '#6b7280',
    marginTop: spacing.sm,
    textAlign: I18nManager.isRTL ? 'right' : 'left',
  },
  cacheNotice: {
    backgroundColor: '#fffbeb',
    borderRadius: 4,
    padding: 6,
    marginBottom: spacing.sm,
  },
  cacheNoticeText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 11,
    color: '#92400e',
    textAlign: I18nManager.isRTL ? 'right' : 'left',
  },
  errorText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 13,
    color: '#dc2626',
    textAlign: I18nManager.isRTL ? 'right' : 'left',
  },
})
