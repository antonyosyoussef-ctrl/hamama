/**
 * VerifySelfieScreen — Story 2.3: Driver Identity Verification Upload
 *
 * Step 2 of 2 in the identity verification flow.
 * Takes a front-facing selfie, then uploads BOTH images (National ID + selfie)
 * to the backend via POST /api/v1/driver/me/verification (multipart/form-data).
 *
 * AC1: "then prompted to take a live selfie (camera switches to front-facing)"
 * AC1: "both images are uploaded to a private, access-controlled cloud storage bucket"
 * AC2: "driver sees a waiting screen after upload"
 * NFR-02.3: National ID and selfie stored in secure private bucket with signed URLs.
 * NFR-05.1: Arabic (ar-EG) all messages.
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
import { useRouter, useLocalSearchParams } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'

const API_URL = process.env['EXPO_PUBLIC_API_URL'] ?? 'http://localhost:3000/api/v1'

export default function VerifySelfieScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ nationalIdUri: string }>()
  const nationalIdUri = params.nationalIdUri ?? ''

  const [selfieUri, setSelfieUri] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function captureSelfie() {
    setLoading(true)
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync()
      if (status !== 'granted') {
        Alert.alert(
          'تصريح الكاميرا',
          'محتاجين إذن الكاميرا عشان تقدر تعمل سيلفي.',
        )
        return
      }

      // Front-facing camera for selfie — AC1
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.8,
        cameraType: ImagePicker.CameraType.front,
      })

      if (!result.canceled && result.assets[0]) {
        setSelfieUri(result.assets[0].uri)
      }
    } catch {
      Alert.alert('خطأ', 'تعذر فتح الكاميرا الأمامية — حاول مرة أخرى')
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit() {
    if (!nationalIdUri || !selfieUri) return

    setLoading(true)
    try {
      // Get Firebase ID token for Authorization header (DriverGuard)
      const auth = getAuth()
      const idToken = await auth.currentUser?.getIdToken()
      if (!idToken) {
        throw new Error('جلسة المستخدم منتهية — افتح التطبيق من جديد')
      }

      // Build multipart/form-data with both images
      // React Native FormData supports { uri, type, name } for file uploads
      const formData = new FormData()
      formData.append('nationalId', {
        uri: nationalIdUri,
        type: 'image/jpeg',
        name: 'national-id.jpg',
      } as unknown as Blob)
      formData.append('selfie', {
        uri: selfieUri,
        type: 'image/jpeg',
        name: 'selfie.jpg',
      } as unknown as Blob)

      const response = await fetch(`${API_URL}/driver/me/verification`, {
        method: 'POST',
        headers: {
          // Do NOT set Content-Type manually for multipart — let fetch set it with the boundary
          Authorization: `Bearer ${idToken}`,
        },
        body: formData,
      })

      if (!response.ok) {
        const err = (await response.json()) as { message?: string }
        throw new Error(err.message ?? 'فشل رفع الصور — حاول مرة أخرى')
      }

      // Upload successful — navigate to waiting screen (AC2)
      router.replace('/(verification)/verification-pending')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'فشل رفع الصور — حاول مرة أخرى'
      Alert.alert('خطأ', message)
    } finally {
      setLoading(false)
    }
  }

  const canSubmit = Boolean(nationalIdUri && selfieUri && !loading)

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Header */}
      <Text style={styles.stepIndicator}>الخطوة 2 من 2</Text>
      <Text style={styles.title}>التقط سيلفي</Text>
      <Text style={styles.subtitle}>
        صوّر وجهك بوضوح بالكاميرا الأمامية{'\n'}
        تأكد إن وشك باين كويس والإضاءة كويسة
      </Text>

      {/* Selfie preview or placeholder */}
      {selfieUri ? (
        <View style={styles.previewContainer}>
          <Image source={{ uri: selfieUri }} style={styles.selfiePreview} resizeMode="cover" />
          <Text style={styles.previewHint}>السيلفي اتلتقط — مش عاجبك؟ اعمل تصوير تاني</Text>
        </View>
      ) : (
        <View style={styles.placeholderContainer}>
          <Text style={styles.placeholderIcon}>🤳</Text>
          <Text style={styles.placeholderText}>هتظهر هنا صورة السيلفي بعد التصوير</Text>
        </View>
      )}

      {/* Capture / Retake Selfie */}
      <TouchableOpacity
        style={[styles.cameraButton, loading && styles.buttonDisabled]}
        onPress={captureSelfie}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel={selfieUri ? 'التقط سيلفي جديد' : 'التقط سيلفي'}
      >
        {loading && !selfieUri ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.cameraButtonText}>
            {selfieUri ? '🔄 سيلفي تاني' : '🤳 التقط السيلفي'}
          </Text>
        )}
      </TouchableOpacity>

      {/* National ID thumbnail (confirmation for user) */}
      {nationalIdUri ? (
        <View style={styles.idThumbnailRow}>
          <Text style={styles.idThumbnailLabel}>✅ بطاقة الهوية</Text>
          <Image source={{ uri: nationalIdUri }} style={styles.idThumbnail} resizeMode="cover" />
        </View>
      ) : null}

      {/* Submit both images */}
      <TouchableOpacity
        style={[styles.submitButton, !canSubmit && styles.buttonDisabled]}
        onPress={handleSubmit}
        disabled={!canSubmit}
        accessibilityRole="button"
        accessibilityLabel="رفع الصور وإرسالها للمراجعة"
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitButtonText}>📤 رفع الصور وإرسالها</Text>
        )}
      </TouchableOpacity>

      {loading && (
        <Text style={styles.uploadingHint}>جاري رفع الصور — استنى لحظة...</Text>
      )}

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
    height: 240,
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
    fontSize: 64,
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
  selfiePreview: {
    width: 200,
    height: 240,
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
  idThumbnailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.sm,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  idThumbnailLabel: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: colors.text,
  },
  idThumbnail: {
    width: 80,
    height: 56,
    borderRadius: 8,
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
  submitButton: {
    width: '100%',
    height: 56,
    backgroundColor: colors.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  submitButtonText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  uploadingHint: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  privacyNote: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
  },
})
