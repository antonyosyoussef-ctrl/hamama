/**
 * SchedulePickerModal — Story 11.2: Scheduled & Recurring Orders
 *
 * Allows customer to pick a future delivery time (1 hour–7 days ahead,
 * 30-minute slots) and optionally enable weekly recurrence.
 *
 * RTL layout; Tajawal font; follows UX-DR22 single-interaction-per-screen.
 */
import React, { useState, useCallback, useMemo } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Switch,
  ScrollView,
  Platform,
} from 'react-native'
import { lightColors as colors, spacing } from '@hamama/ui'
import { I18nManager } from 'react-native'

// Force RTL
I18nManager.forceRTL(true)

const ARABIC_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const ARABIC_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
]

export interface SchedulePickerResult {
  scheduledFor: string  // ISO 8601
  isRecurring: boolean
}

interface SchedulePickerModalProps {
  visible: boolean
  onConfirm: (result: SchedulePickerResult) => void
  onCancel: () => void
}

/** Returns array of valid 30-min slots between minTime and maxTime */
function buildSlots(minTime: Date, maxTime: Date): Date[] {
  const slots: Date[] = []
  // Round up to next 30-min boundary
  const start = new Date(minTime)
  const minutes = start.getMinutes()
  const roundedMinutes = Math.ceil(minutes / 30) * 30
  start.setMinutes(roundedMinutes, 0, 0)
  if (start <= minTime) start.setMinutes(start.getMinutes() + 30)

  const current = new Date(start)
  while (current <= maxTime) {
    slots.push(new Date(current))
    current.setMinutes(current.getMinutes() + 30)
  }
  return slots
}

function formatSlotLabel(date: Date): string {
  const dayName = ARABIC_DAYS[date.getDay()]
  const day = date.getDate()
  const month = ARABIC_MONTHS[date.getMonth()]
  const hours = date.getHours()
  const minutes = date.getMinutes()
  const period = hours < 12 ? 'ص' : 'م'
  const hour12 = hours % 12 || 12
  const minStr = minutes === 0 ? '00' : '30'
  return `${dayName} ${day} ${month} — ${hour12}:${minStr} ${period}`
}

export function SchedulePickerModal({
  visible,
  onConfirm,
  onCancel,
}: SchedulePickerModalProps) {
  const [selectedSlot, setSelectedSlot] = useState<Date | null>(null)
  const [isRecurring, setIsRecurring] = useState(false)

  const slots = useMemo(() => {
    const now = new Date()
    const minTime = new Date(now.getTime() + 60 * 60 * 1000) // +1 hour
    const maxTime = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) // +7 days
    return buildSlots(minTime, maxTime)
  }, [visible]) // recalculate each time modal opens

  const handleConfirm = useCallback(() => {
    if (!selectedSlot) return
    onConfirm({
      scheduledFor: selectedSlot.toISOString(),
      isRecurring,
    })
    // Reset state
    setSelectedSlot(null)
    setIsRecurring(false)
  }, [selectedSlot, isRecurring, onConfirm])

  const handleCancel = useCallback(() => {
    setSelectedSlot(null)
    setIsRecurring(false)
    onCancel()
  }, [onCancel])

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleCancel}
      accessibilityViewIsModal
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.title}>جدوِل الطلب</Text>
          <Text style={styles.subtitle}>اختر وقت التسليم (من ساعة إلى 7 أيام)</Text>

          <ScrollView style={styles.slotList} showsVerticalScrollIndicator={false}>
            {slots.map((slot) => {
              const isSelected = selectedSlot?.getTime() === slot.getTime()
              return (
                <TouchableOpacity
                  key={slot.toISOString()}
                  style={[styles.slotRow, isSelected && styles.slotRowSelected]}
                  onPress={() => setSelectedSlot(slot)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={formatSlotLabel(slot)}
                >
                  <Text style={[styles.slotText, isSelected && styles.slotTextSelected]}>
                    {isSelected ? '✓  ' : '     '}
                    {formatSlotLabel(slot)}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </ScrollView>

          {/* Recurring toggle */}
          <View style={styles.recurringRow}>
            <Text style={styles.recurringLabel}>كرر كل أسبوع</Text>
            <Switch
              value={isRecurring}
              onValueChange={setIsRecurring}
              trackColor={{ false: colors.border, true: colors.terracottaGold }}
              thumbColor="#fff"
              accessibilityLabel="تفعيل التكرار الأسبوعي"
            />
          </View>

          {/* Actions */}
          <TouchableOpacity
            style={[styles.confirmButton, !selectedSlot && styles.confirmButtonDisabled]}
            onPress={handleConfirm}
            disabled={!selectedSlot}
            accessibilityRole="button"
            accessibilityLabel="تأكيد الجدولة"
          >
            <Text style={styles.confirmButtonText}>تأكيد الجدولة</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={handleCancel}
            accessibilityRole="button"
            accessibilityLabel="إلغاء"
          >
            <Text style={styles.cancelButtonText}>إلغاء</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: Platform.OS === 'ios' ? 36 : spacing.lg,
    maxHeight: '80%',
  },
  title: {
    fontSize: 20,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  slotList: {
    maxHeight: 260,
    marginBottom: spacing.md,
  },
  slotRow: {
    paddingVertical: 12,
    paddingHorizontal: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.xs,
    backgroundColor: '#F7F5F2',
  },
  slotRowSelected: {
    backgroundColor: '#FFF3E0',
    borderWidth: 1.5,
    borderColor: colors.terracottaGold,
  },
  slotText: {
    fontSize: 15,
    fontFamily: 'Tajawal-Regular',
    color: colors.text,
    textAlign: 'right',
  },
  slotTextSelected: {
    fontFamily: 'Tajawal-Bold',
    color: colors.terracottaGold,
  },
  recurringRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginBottom: spacing.md,
  },
  recurringLabel: {
    fontSize: 16,
    fontFamily: 'Tajawal-Medium',
    color: colors.text,
  },
  confirmButton: {
    backgroundColor: colors.terracottaGold,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  confirmButtonDisabled: {
    opacity: 0.5,
  },
  confirmButtonText: {
    fontSize: 17,
    fontFamily: 'Tajawal-Bold',
    color: '#fff',
  },
  cancelButton: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  cancelButtonText: {
    fontSize: 15,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
  },
})
