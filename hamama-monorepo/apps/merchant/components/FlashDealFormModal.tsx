/**
 * FlashDealFormModal — Story 11.5: عروض فلاش
 *
 * Modal form for creating a flash deal on a product.
 * Fields: discount % (10–70), duration (1/2/4/8 h), optional note (≤60 chars).
 */
import React, { useState } from 'react'
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native'
import { lightColors as colors, spacing } from '@hamama/ui'
import type { MerchantInventoryProduct } from '@hamama/shared-types'

const DISCOUNT_OPTIONS = [10, 15, 20, 25, 30, 40, 50, 70]
const DURATION_OPTIONS: Array<{ label: string; value: 1 | 2 | 4 | 8 }> = [
  { label: '1 ساعة', value: 1 },
  { label: '2 ساعة', value: 2 },
  { label: '4 ساعات', value: 4 },
  { label: '8 ساعات', value: 8 },
]

interface FlashDealFormModalProps {
  visible: boolean
  product: MerchantInventoryProduct | null
  onClose: () => void
  onSubmit: (dto: { productId: string; discountPercent: number; durationHours: 1 | 2 | 4 | 8; note?: string }) => Promise<void>
}

export function FlashDealFormModal({ visible, product, onClose, onSubmit }: FlashDealFormModalProps) {
  const [discountPercent, setDiscountPercent] = useState<number>(20)
  const [durationHours, setDurationHours] = useState<1 | 2 | 4 | 8>(2)
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!product) return null

  const dealPrice = product.price * (1 - discountPercent / 100)

  const handleSubmit = async () => {
    if (note.length > 60) {
      setError('الملاحظة يجب أن لا تتجاوز 60 حرف')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await onSubmit({
        productId: product.id,
        discountPercent,
        durationHours,
        note: note.trim() || undefined,
      })
      setNote('')
      setDiscountPercent(20)
      setDurationHours(2)
      onClose()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'حدث خطأ — جرب تاني'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const handleClose = () => {
    if (submitting) return
    Alert.alert('إلغاء؟', 'هتخسر التعديلات', [
      { text: 'مش دلوقتي', style: 'cancel' },
      {
        text: 'إلغاء', style: 'destructive', onPress: () => {
          setNote('')
          setError(null)
          onClose()
        }
      },
    ])
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>عرض فلاش 🔥</Text>
          <TouchableOpacity
            onPress={handleClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="إغلاق"
          >
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Product summary */}
        <View style={styles.productCard}>
          <Text style={styles.productName}>{product.name}</Text>
          <Text style={styles.productPrice}>السعر الأصلي: {product.price.toFixed(2)} ج.م</Text>
          <Text style={styles.dealPreview}>
            سعر العرض: {dealPrice.toFixed(2)} ج.م ({discountPercent}% خصم)
          </Text>
        </View>

        {/* Discount picker */}
        <Text style={styles.sectionLabel}>الخصم</Text>
        <View style={styles.optionsRow}>
          {DISCOUNT_OPTIONS.map((pct) => (
            <TouchableOpacity
              key={pct}
              style={[styles.optionChip, discountPercent === pct && styles.optionChipSelected]}
              onPress={() => setDiscountPercent(pct)}
              accessibilityRole="radio"
              accessibilityState={{ selected: discountPercent === pct }}
            >
              <Text style={[styles.optionText, discountPercent === pct && styles.optionTextSelected]}>
                {pct}%
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Duration picker */}
        <Text style={styles.sectionLabel}>المدة</Text>
        <View style={styles.optionsRow}>
          {DURATION_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[styles.optionChip, durationHours === opt.value && styles.optionChipSelected]}
              onPress={() => setDurationHours(opt.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: durationHours === opt.value }}
            >
              <Text style={[styles.optionText, durationHours === opt.value && styles.optionTextSelected]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Optional note */}
        <Text style={styles.sectionLabel}>ملاحظة (اختياري)</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="مثلاً: كمية محدودة — اطلب بسرعة!"
          placeholderTextColor={colors.textSecondary ?? '#999'}
          maxLength={60}
          style={styles.noteInput}
          multiline
          textAlign="right"
          accessibilityLabel="ملاحظة اختيارية"
          testID="note-input"
        />
        <Text style={styles.noteCount}>{note.length}/60</Text>

        {error && (
          <Text style={styles.errorText} accessibilityLiveRegion="assertive">
            {error}
          </Text>
        )}

        {/* Submit */}
        <TouchableOpacity
          style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
          onPress={() => void handleSubmit()}
          disabled={submitting}
          accessibilityRole="button"
          accessibilityLabel="ابدأ العرض"
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>ابدأ العرض 🔥</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background ?? '#fff',
  },
  content: {
    padding: spacing.lg,
    paddingBottom: 60,
  },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 22,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text ?? '#111',
  },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 20,
    color: colors.textSecondary ?? '#666',
  },
  productCard: {
    backgroundColor: '#FFF8E1',
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: '#FFD54F',
  },
  productName: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: '#333',
    textAlign: 'right',
    marginBottom: spacing.xs,
  },
  productPrice: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: '#666',
    textAlign: 'right',
  },
  dealPreview: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#E65100',
    textAlign: 'right',
    marginTop: spacing.xs,
  },
  sectionLabel: {
    fontSize: 15,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text ?? '#111',
    textAlign: 'right',
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  optionsRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  optionChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#DDD',
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionChipSelected: {
    backgroundColor: '#FF6D00',
    borderColor: '#FF6D00',
  },
  optionText: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: '#555',
  },
  optionTextSelected: {
    color: '#fff',
  },
  noteInput: {
    borderWidth: 1,
    borderColor: colors.border ?? '#ddd',
    borderRadius: 10,
    padding: spacing.md,
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: colors.text ?? '#111',
    minHeight: 80,
    textAlignVertical: 'top',
    backgroundColor: '#FAFAFA',
  },
  noteCount: {
    fontSize: 12,
    color: colors.textSecondary ?? '#999',
    textAlign: 'left',
    marginTop: 4,
  },
  errorText: {
    marginTop: spacing.md,
    color: colors.error ?? '#dc2626',
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    textAlign: 'right',
  },
  submitBtn: {
    marginTop: spacing.xl,
    backgroundColor: '#FF6D00',
    borderRadius: 12,
    paddingVertical: spacing.md,
    alignItems: 'center',
    minHeight: 52,
    justifyContent: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
})
