/**
 * VerifyIdentityScreen — Story 2.3: Driver Identity Verification Upload
 *
 * Step 1 of 2 in the identity verification flow.
 * Prompts the driver to photograph the front of their National ID
 * using the rear-facing camera.
 *
 * AC1: "they are prompted to photograph the front of their National ID
 *       using the device camera" (rear-facing).
 * NFR-05.1: Arabic (ar-EG) instructions.
 * NFR-05.3: Minimum 48dp touch targets.
 * NFR-02.3: Images handled securely — not stored locally after upload.
 */
import React, { useState } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native'
import { useRouter } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { lightColors as colors, spacing } from '@hamama/ui'

export default function VerifyIdentityScreen() {
  const router = useRouter()
  const [nationalIdUri, setNationalIdUri] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function captureNationalId() {
    setLoading(true)
    try {
      // Request camera permission
      const { status } = await ImagePicker.requestCameraPermissionsAsync()
      if (status !== 'granted') {
        Alert.alert(
          'تصريح الكاميرا',
          'محتاجين إذن الكاميرا عشان تقدر ترفع الوثائق. افتح الإعدادات وفعّل الكاميرا.',
        )
        return
      }

      // Open rear camera for National ID photo
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        // Rear camera — default (no cameraType needed for rear)
      })

      if (!result.canceled && result.assets[0]) {
        setNationalIdUri(result.assets[0].uri)
      }
    } catch {
      Alert.alert('خطأ', 'تعذر فتح الكاميرا — حاول مرة أخرى')
    } finally {
      setLoading(false)
    }
  }

  function handleNext() {
    if (!nationalIdUri) return
    // Pass the National ID photo URI to the selfie screen
    router.push({
      pathname: '/(verification)/verify-selfie',
      params: { nationalIdUri },
    })
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Header */}
      <Text style={styles.stepIndicator}>الخطوة 1 من 2</Text>
      <Text style={styles.title}>صوّر بطاقة الهوية</Text>
      <Text style={styles.subtitle}>
        صوّر الوجه الأمامي لبطاقة الرقم القومي بوضوح{'\n'}
        متأكدش إن الأرقام والاسم باينين كويس
      </Text>

      {/* Illustration / Preview */}
      {nationalIdUri ? (
        <View style={styles.previewContainer}>
          <Image source={{ uri: nationalIdUri }} style={styles.preview} resizeMode="cover" />
          <Text style={styles.previewHint}>الصورة اتلتقطت — مش عاجبك؟ اعمل تصوير تاني</Text>
        </View>
      ) : (
        <View style={styles.placeholderContainer}>
          <Text style={styles.placeholderIcon}>🪪</Text>
          <Text style={styles.placeholderText}>هتظهر هنا صورة البطاقة بعد التصوير</Text>
        </View>
      )}

      {/* Capture / Retake Button */}
      <TouchableOpacity
        style={[styles.cameraButton, loading && styles.buttonDisabled]}
        onPress={captureNationalId}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel={nationalIdUri ? 'التقط صورة جديدة لبطاقة الهوية' : 'التقط صورة بطاقة الهوية'}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.cameraButtonText}>
            {nationalIdUri ? '🔄 تصوير تاني' : '📷 التقط صورة البطاقة'}
          </Text>
        )}
      </TouchableOpacity>

      {/* Next Button — only active once photo is taken */}
      <TouchableOpacity
        style={[styles.nextButton, !nationalIdUri && styles.buttonDisabled]}
        onPress={handleNext}
        disabled={!nationalIdUri}
        accessibilityRole="button"
        accessibilityLabel="الخطوة التالية: السيلفي"
      >
        <Text style={styles.nextButtonText}>التالي — السيلفي</Text>
      </TouchableOpacity>

      {/* Privacy note */}
      <Text style={styles.privacyNote}>
        🔒 صورك بتتخزن في بيئة آمنة ومحمية — مش هتتشارك مع أي حد غير الإدارة
      </Text>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  stepIndicator: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 26,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: spacing.xl,
  },
  placeholderContainer: {
    width: '100%',
    height: 200,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  placeholderIcon: {
    fontSize: 56,
    marginBottom: spacing.sm,
  },
  placeholderText: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  previewContainer: {
    width: '100%',
    marginBottom: spacing.md,
    alignItems: 'center',
  },
  preview: {
    width: '100%',
    height: 220,
    borderRadius: 16,
    marginBottom: spacing.sm,
  },
  previewHint: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  cameraButton: {
    width: '100%',
    height: 56,
    backgroundColor: colors.secondary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  cameraButtonText: {
    fontSize: 17,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  nextButton: {
    width: '100%',
    height: 56,
    backgroundColor: colors.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  nextButtonText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  privacyNote: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: spacing.md,
  },
})
