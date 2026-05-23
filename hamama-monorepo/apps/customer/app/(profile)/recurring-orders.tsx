/**
 * Recurring Orders Screen — Story 11.2
 *
 * Lists all pending/active recurring scheduled orders.
 * Customer can view or cancel each recurring schedule.
 * RTL layout, Tajawal font.
 */
import React, { useCallback } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  Alert,
  I18nManager,
} from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import { useScheduledOrders, useCancelScheduledOrder } from '../../hooks/useScheduledOrders'
import type { ScheduledOrderResponse } from '@hamama/shared-types'

I18nManager.forceRTL(true)

const ARABIC_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']

function formatScheduledDate(isoString: string): string {
  const date = new Date(isoString)
  const dayName = ARABIC_DAYS[date.getDay()]
  const day = date.getDate()
  const month = date.getMonth() + 1
  const hour = date.getHours()
  const min = date.getMinutes()
  const period = hour < 12 ? 'ص' : 'م'
  const hour12 = hour % 12 || 12
  const minStr = min === 0 ? '00' : '30'
  return `${dayName} ${day}/${month} — ${hour12}:${minStr} ${period}`
}

function RecurringOrderCard({
  order,
  onCancel,
}: {
  order: ScheduledOrderResponse
  onCancel: (id: string) => void
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardDate}>{formatScheduledDate(order.scheduledFor)}</Text>
        {order.isRecurring && <Text style={styles.recurringTag}>🔄 أسبوعي</Text>}
      </View>
      <Text style={styles.cardStatus}>
        الحالة: {order.status === 'pending' ? 'قيد الانتظار' : order.status === 'triggered' ? 'تم التشغيل' : 'ملغي'}
      </Text>
      {order.status === 'pending' && (
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => onCancel(order.id)}
          accessibilityRole="button"
          accessibilityLabel="إلغاء هذا الجدول"
        >
          <Text style={styles.cancelButtonText}>إلغاء</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

export default function RecurringOrdersScreen() {
  const router = useRouter()
  const { data: orders, isLoading } = useScheduledOrders()
  const { mutate: cancelOrder, isPending: isCancelling } = useCancelScheduledOrder()

  const handleCancel = useCallback(
    (id: string) => {
      Alert.alert(
        'إلغاء الجدول',
        'هل تريد إلغاء هذا الجدول؟',
        [
          { text: 'لا', style: 'cancel' },
          {
            text: 'نعم، إلغاء',
            style: 'destructive',
            onPress: () => cancelOrder(id),
          },
        ],
      )
    },
    [cancelOrder],
  )

  const recurringOrders = orders?.filter((o) => o.isRecurring) ?? []
  const oneTimeScheduled = orders?.filter((o) => !o.isRecurring && o.status === 'pending') ?? []

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="رجوع"
        >
          <Text style={styles.backText}>→</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>الطلبات المجدولة</Text>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.terracottaGold} />
        </View>
      ) : orders?.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyIcon}>⏰</Text>
          <Text style={styles.emptyTitle}>مفيش طلبات مجدولة</Text>
          <Text style={styles.emptySubtitle}>يمكنك جدولة طلب من شاشة الدفع</Text>
        </View>
      ) : (
        <FlatList
          data={[...recurringOrders, ...oneTimeScheduled]}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            recurringOrders.length > 0 ? (
              <Text style={styles.sectionTitle}>🔄 متكررة أسبوعياً</Text>
            ) : null
          }
          renderItem={({ item, index }) => {
            const showOneTimeHeader =
              index === recurringOrders.length && oneTimeScheduled.length > 0
            return (
              <View>
                {showOneTimeHeader && (
                  <Text style={styles.sectionTitle}>⏰ مرة واحدة</Text>
                )}
                <RecurringOrderCard order={item} onCancel={handleCancel} />
              </View>
            )
          }}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDFAF6',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: 56,
    paddingBottom: spacing.md,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backText: {
    fontSize: 22,
    color: colors.text,
    marginLeft: spacing.sm,
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    textAlign: 'center',
    marginRight: spacing.lg,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyIcon: {
    fontSize: 48,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
  },
  list: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    marginBottom: spacing.sm,
    textAlign: 'right',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  cardDate: {
    fontSize: 15,
    fontFamily: 'Tajawal-Medium',
    color: colors.text,
    flex: 1,
    textAlign: 'right',
  },
  recurringTag: {
    fontSize: 13,
    fontFamily: 'Tajawal-Regular',
    color: colors.terracottaGold,
    marginLeft: spacing.sm,
  },
  cardStatus: {
    fontSize: 13,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.xs,
  },
  cancelButton: {
    alignSelf: 'flex-end',
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ef4444',
    marginTop: spacing.xs,
  },
  cancelButtonText: {
    fontSize: 14,
    fontFamily: 'Tajawal-Medium',
    color: '#ef4444',
  },
})
