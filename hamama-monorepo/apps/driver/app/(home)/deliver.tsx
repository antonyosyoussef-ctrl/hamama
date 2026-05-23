/**
 * DeliverScreen — Story 6.3: Delivery Photo Confirmation + Story 15-7 AC6
 *
 * Opens the rear camera as soon as the driver taps "تسليم الطلب".
 * After photo confirmation, uploads the image as multipart/form-data to
 * POST /api/v1/orders/:orderId/deliver (DriverGuard).
 *
 * AC1: Camera opens directly (launchCameraAsync called on mount).
 * AC2: On upload success the order transitions to delivered.
 * AC6: If upload fails the order is NOT marked delivered; driver sees retry.
 * NFR-05.1: Arabic (ar-EG) all UI strings.
 *
 * Story 15-7 AC6: "مشكلة في التوصيل؟" button shows policy bottom sheet with
 * failure reason options and the relevant policy clause for each.
 */
import React, { useState, useEffect } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  Modal,
  SafeAreaView,
} from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { deliverOrder } from '@hamama/api-client'

// Story 15-7: Failure reason → policy clause mapping
// Each clause will eventually come from `bodyAr` section markers.
// Hardcoded excerpts here as a sensible default; the admin can update
// via the content management page, but the driver sees the key rules.
const FAILURE_REASONS = [
  {
    key: 'customer_absent',
    label: 'العميل غائب / لا يرد',
    policyExcerpt:
      'إذا لم يتمكن السائق من التواصل مع العميل خلال 3 دقائق من الوصول، يُعاد الطلب إلى المتجر والرسوم غير مستردة.',
  },
  {
    key: 'wrong_address',
    label: 'عنوان خاطئ / لا يمكن الوصول',
    policyExcerpt:
      'في حال كان العنوان المُدخَل خاطئاً أو يتعذّر الوصول إليه، يحق للسائق إعادة الطلب وإخطار خدمة العملاء.',
  },
  {
    key: 'refused_delivery',
    label: 'العميل رفض استلام الطلب',
    policyExcerpt:
      'رفض العميل استلام الطلب دون مبرر مقبول يُعدّ توصيلاً فاشلاً؛ تُسترد رسوم التوصيل وفق السياسة العامة.',
  },
] as const

export default function DeliverScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ orderId: string }>()
  const orderId = params.orderId ?? ''

  const [photoUri, setPhotoUri] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Story 15-7 AC6: failed delivery policy bottom sheet
  const [policySheetVisible, setPolicySheetVisible] = useState(false)
  const [selectedReason, setSelectedReason] = useState<(typeof FAILURE_REASONS)[number] | null>(null)

  // AC1: Open camera immediately on screen mount
  useEffect(() => {
    void capturePhoto()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function capturePhoto() {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync()
      if (status !== 'granted') {
        Alert.alert(
          'تصريح الكاميرا',
          'محتاجين إذن الكاميرا عشان تصوّر دليل التسليم.',
          [{ text: 'حسناً', onPress: () => router.back() }],
        )
        return
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
        cameraType: ImagePicker.CameraType.back,
      })

      if (!result.canceled && result.assets[0]) {
        setPhotoUri(result.assets[0].uri)
      }
    } catch {
      Alert.alert('خطأ', 'تعذر فتح الكاميرا — حاول مرة أخرى')
    }
  }

  async function handleSubmit() {
    if (!photoUri || !orderId) return

    setLoading(true)
    try {
      const auth = getAuth()
      const idToken = await auth.currentUser?.getIdToken()
      if (!idToken) {
        throw new Error('جلسة المستخدم منتهية — افتح التطبيق من جديد')
      }

      await deliverOrder(idToken, orderId, photoUri, 'image/jpeg')

      // AC2: Delivery confirmed — navigate home
      Alert.alert(
        'تم التسليم! 🎉',
        'تم توصيل الطلب بنجاح وتم إبلاغ العميل.',
        [
          {
            text: 'حسناً',
            onPress: () => router.replace('/(home)/'),
          },
        ],
      )
    } catch (err) {
      // AC6: Show retry on failure; order stays picked_up
      const message = err instanceof Error ? err.message : 'حصل خطأ — حاول مرة أخرى'
      Alert.alert(
        'فشل التسليم',
        message,
        [
          { text: 'إعادة المحاولة', onPress: handleSubmit },
          { text: 'إلغاء', style: 'cancel' },
        ],
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>تسليم الطلب</Text>
      <Text style={styles.subtitle}>صوّر الطلب عند باب العميل دليلاً على التسليم</Text>

      {/* Photo preview */}
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={styles.preview} resizeMode="cover" />
      ) : (
        <View style={styles.placeholder}>
          <Text style={styles.placeholderIcon}>📷</Text>
          <Text style={styles.placeholderText}>لم يتم التقاط صورة بعد</Text>
        </View>
      )}

      {/* Retake photo */}
      <TouchableOpacity
        style={styles.retakeBtn}
        onPress={() => void capturePhoto()}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel="زر إعادة التصوير"
      >
        <Text style={styles.retakeBtnText}>إعادة التصوير</Text>
      </TouchableOpacity>

      {/* Confirm delivery */}
      <TouchableOpacity
        style={[styles.confirmBtn, (!photoUri || loading) && styles.disabledBtn]}
        onPress={() => void handleSubmit()}
        disabled={!photoUri || loading}
        accessibilityRole="button"
        accessibilityLabel="تأكيد التسليم"
        accessibilityHint="يرفع صورة تأكيد وسيخطر العميل بالتسليم"
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.confirmBtnText}>تأكيد التسليم</Text>
        )}
      </TouchableOpacity>

      {/* Story 15-7 AC6: Failed delivery policy shortcut */}
      <TouchableOpacity
        style={styles.problemBtn}
        onPress={() => { setSelectedReason(null); setPolicySheetVisible(true) }}
        accessibilityRole="button"
        accessibilityLabel="مشكلة في التوصيل؟"
      >
        <Text style={styles.problemBtnText}>مشكلة في التوصيل؟</Text>
      </TouchableOpacity>

      {/* Story 15-7 AC6: Policy bottom sheet */}
      <Modal
        visible={policySheetVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setPolicySheetVisible(false)}
        accessible
        accessibilityViewIsModal
      >
        <View style={styles.sheetOverlay}>
          <SafeAreaView style={styles.sheetContainer}>
            {/* Handle */}
            <View style={styles.sheetHandle} />

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.sheetTitle}>سياسة الفشل في التوصيل</Text>
              <Text style={styles.sheetSubtitle}>اختر سبب المشكلة لعرض السياسة المتعلقة به:</Text>

              {/* Reason buttons */}
              {FAILURE_REASONS.map((reason) => (
                <TouchableOpacity
                  key={reason.key}
                  style={[
                    styles.reasonBtn,
                    selectedReason?.key === reason.key && styles.reasonBtnSelected,
                  ]}
                  onPress={() => setSelectedReason(reason)}
                  accessibilityRole="button"
                  accessibilityLabel={reason.label}
                  accessibilityState={{ selected: selectedReason?.key === reason.key }}
                >
                  <Text
                    style={[
                      styles.reasonBtnText,
                      selectedReason?.key === reason.key && styles.reasonBtnTextSelected,
                    ]}
                  >
                    {reason.label}
                  </Text>
                </TouchableOpacity>
              ))}

              {/* Policy clause for selected reason */}
              {selectedReason && (
                <View style={styles.policyClause}>
                  <Text style={styles.policyClauseTitle}>نص السياسة:</Text>
                  <Text style={styles.policyClauseText}>{selectedReason.policyExcerpt}</Text>
                </View>
              )}
            </ScrollView>

            <TouchableOpacity
              style={styles.sheetCloseBtn}
              onPress={() => setPolicySheetVisible(false)}
              accessibilityRole="button"
              accessibilityLabel="إغلاق"
            >
              <Text style={styles.sheetCloseBtnText}>إغلاق</Text>
            </TouchableOpacity>
          </SafeAreaView>
        </View>
      </Modal>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xl,
  },
  title: {
    fontSize: 26,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  preview: {
    width: '100%',
    height: 260,
    borderRadius: 14,
    marginBottom: spacing.md,
    backgroundColor: '#e5e7eb',
  },
  placeholder: {
    width: '100%',
    height: 260,
    borderRadius: 14,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  placeholderIcon: {
    fontSize: 48,
    marginBottom: spacing.sm,
  },
  placeholderText: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
  },
  retakeBtn: {
    width: '100%',
    paddingVertical: spacing.sm,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.primary ?? '#2563eb',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  retakeBtnText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: colors.primary ?? '#2563eb',
  },
  confirmBtn: {
    width: '100%',
    paddingVertical: spacing.md,
    borderRadius: 12,
    backgroundColor: '#16a34a',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  confirmBtnText: {
    fontSize: 17,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  disabledBtn: {
    opacity: 0.5,
  },
  // Story 15-7 AC6: failed delivery policy bottom sheet styles
  problemBtn: {
    width: '100%',
    paddingVertical: spacing.sm,
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  problemBtnText: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary ?? '#6b7280',
    textDecorationLine: 'underline',
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: colors.background ?? '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    maxHeight: '80%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#d1d5db',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: spacing.md,
  },
  sheetTitle: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text ?? '#1f2937',
    textAlign: 'right',
    marginBottom: 4,
  },
  sheetSubtitle: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary ?? '#6b7280',
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  reasonBtn: {
    padding: spacing.sm,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginBottom: spacing.xs,
    backgroundColor: '#f9fafb',
  },
  reasonBtnSelected: {
    borderColor: colors.terracottaGold ?? '#c2410c',
    backgroundColor: (colors.terracottaGold ?? '#c2410c') + '15',
  },
  reasonBtnText: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 14,
    color: colors.text ?? '#1f2937',
    textAlign: 'right',
  },
  reasonBtnTextSelected: {
    fontFamily: 'Tajawal_700Bold',
    color: colors.terracottaGold ?? '#c2410c',
  },
  policyClause: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: 8,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  policyClauseTitle: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 12,
    color: '#92400e',
    textAlign: 'right',
    marginBottom: 4,
  },
  policyClauseText: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 13,
    color: '#78350f',
    lineHeight: 22,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  sheetCloseBtn: {
    marginTop: spacing.md,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.terracottaGold ?? '#c2410c',
    alignItems: 'center',
  },
  sheetCloseBtnText: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 16,
    color: '#fff',
  },
})
