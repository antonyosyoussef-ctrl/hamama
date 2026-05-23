/**
 * AssignmentCard — Story 6.1 AC1, AC2, AC3
 *
 * Full-screen card shown when a driver:new_assignment event is received.
 * Displays merchant names, neighborhood, estimated earnings, and
 * Arabic قبول / تجاهل buttons.
 *
 * UX: primary action (قبول) anchored to bottom half for one-hand use (AC UX req).
 * NFR-05.3: 56dp touch targets (above 48dp minimum).
 * NFR-05.1: Arabic (ar-EG) primary language.
 */
import React from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
} from 'react-native'
import { lightColors as colors, spacing } from '@hamama/ui'
import type { DriverAssignmentEvent } from '@hamama/shared-types'

interface AssignmentCardProps {
  event: DriverAssignmentEvent
  status: 'pending' | 'accepting' | 'error'
  errorMessage?: string
  onAccept: () => void
  onIgnore: () => void
}

export function AssignmentCard({
  event,
  status,
  errorMessage,
  onAccept,
  onIgnore,
}: AssignmentCardProps) {
  const isAccepting = status === 'accepting'

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerIcon}>🕊️</Text>
          <Text style={styles.headerTitle}>طلب توصيل جديد!</Text>
        </View>

        {/* Merchant names */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>المحلات</Text>
          {event.merchantNames.map((name, i) => (
            <Text key={i} style={styles.merchantName}>
              {i + 1}. {name}
            </Text>
          ))}
        </View>

        {/* Earnings */}
        <View style={styles.earningsRow}>
          <Text style={styles.earningsLabel}>المكسب المتوقع</Text>
          <Text style={styles.earningsValue}>
            {event.estimatedEarningsEGP.toFixed(0)} ج.م
          </Text>
        </View>

        {/* Error message */}
        {status === 'error' && errorMessage ? (
          <Text style={styles.errorText}>{errorMessage}</Text>
        ) : null}

        {/* Action buttons — bottom half per UX requirement */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.acceptBtn, isAccepting && styles.disabledBtn]}
            onPress={onAccept}
            disabled={isAccepting}
            accessibilityRole="button"
            accessibilityLabel="قبول الطلب"
            accessibilityHint="يفتح شاشة المسار"
          >
            {isAccepting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.acceptBtnText}>قبول</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.ignoreBtn, isAccepting && styles.disabledBtn]}
            onPress={onIgnore}
            disabled={isAccepting}
            accessibilityRole="button"
            accessibilityLabel="تجاهل الطلب"
          >
            <Text style={styles.ignoreBtnText}>تجاهل</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingTop: 60,
    paddingBottom: spacing.xl,
    justifyContent: 'space-between',
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  headerIcon: {
    fontSize: 56,
    marginBottom: spacing.sm,
  },
  headerTitle: {
    fontSize: 26,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'center',
  },
  section: {
    backgroundColor: colors.surface ?? '#f5f5f5',
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  sectionLabel: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    textAlign: 'right',
  },
  merchantName: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: 4,
  },
  earningsRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface ?? '#f5f5f5',
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  earningsLabel: {
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
  },
  earningsValue: {
    fontSize: 22,
    fontFamily: 'Tajawal_700Bold',
    color: colors.primary ?? '#2563eb',
  },
  errorText: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.error ?? '#dc2626',
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
  acceptBtn: {
    backgroundColor: colors.primary ?? '#2563eb',
    borderRadius: 14,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ignoreBtn: {
    borderWidth: 1.5,
    borderColor: colors.border ?? '#e5e7eb',
    borderRadius: 14,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  ignoreBtnText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
  },
  disabledBtn: {
    opacity: 0.6,
  },
})
