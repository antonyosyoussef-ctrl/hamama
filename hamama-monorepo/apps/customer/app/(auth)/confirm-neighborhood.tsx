/**
 * ConfirmNeighborhoodScreen — Story 3.1 AC2
 *
 * Shown after GPS permission is granted during OTP step.
 * Displays the auto-detected neighborhood for customer confirmation.
 *
 * Happy path: nearest neighborhood found → show name + shop count → customer taps "تأكيد"
 *   → saveCustomerAddress (default=true) + setNeighborhood in Zustand → /(home)
 * Fallback (GPS denied / NEIGHBORHOOD_NOT_FOUND): → /(auth)/neighborhood-select
 *
 * NFR-05.1: Full Arabic (ar-EG), RTL layout.
 * NFR-05.3: Minimum touch target 48dp.
 */
import React from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing, SkeletonPlaceholder } from '@hamama/ui'
import {
  getNearestNeighborhood,
  saveCustomerAddress,
} from '@hamama/api-client'
import { LOCATION_KEYS } from '../../constants/query-keys'
import { useLocationStore } from '../../stores/location.store'

export default function ConfirmNeighborhoodScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ lat: string; lng: string }>()
  const lat = params.lat != null ? parseFloat(params.lat) : null
  const lng = params.lng != null ? parseFloat(params.lng) : null
  const setNeighborhood = useLocationStore((s) => s.setNeighborhood)

  // Fetch nearest neighborhood using PostGIS query
  const { data: neighborhood, isLoading, isError } = useQuery({
    queryKey: LOCATION_KEYS.nearest(lat, lng),
    queryFn: async () => {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      return getNearestNeighborhood(idToken, lat!, lng!)
    },
    enabled: lat !== null && lng !== null,
    retry: 1,
  })

  const saveMutation = useMutation({
    mutationFn: async () => {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      return saveCustomerAddress(idToken, {
        lat: lat!,
        lng: lng!,
        neighborhoodId: neighborhood!.id,
        isDefault: true,
      })
    },
    onSuccess: () => {
      setNeighborhood(
        {
          id: neighborhood!.id,
          displayNameAr: neighborhood!.displayNameAr,
          activeShopCount: neighborhood!.activeShopCount,
        },
        lat!,
        lng!,
      )
      router.replace('/(home)')
    },
    onError: () => {
      Alert.alert('خطأ', 'مش قادر يحفظ عنوانك — حاول مرة أخرى')
    },
  })

  function handleChange() {
    router.replace('/(auth)/neighborhood-select' as never)
  }

  if (isLoading) {
    return (
      <View style={styles.container}>
        <SkeletonPlaceholder width={240} height={32} style={styles.skeletonTitle} />
        <SkeletonPlaceholder width={160} height={20} style={styles.skeletonSub} />
        <SkeletonPlaceholder width="100%" height={56} style={styles.skeletonBtn} />
      </View>
    )
  }

  if (isError || !neighborhood) {
    return (
      <View style={styles.container}>
        <Text style={styles.icon}>📍</Text>
        <Text style={styles.title}>لم نتمكن من تحديد حيك</Text>
        <Text style={styles.subtitle}>اختار حيك يدوياً من القائمة</Text>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={handleChange}
          accessibilityRole="button"
          accessibilityLabel="اختار حيك يدوي"
        >
          <Text style={styles.primaryBtnText}>اختار يدوي</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <Text style={styles.icon}>📍</Text>
      <Text style={styles.title}>{neighborhood.displayNameAr}</Text>
      <Text style={styles.subtitle}>
        {neighborhood.activeShopCount > 0
          ? `${neighborhood.activeShopCount} محل متاح في حيك`
          : 'مفيش محلات متاحة دلوقتي — هيتوفروا قريباً'}
      </Text>

      <TouchableOpacity
        style={[styles.primaryBtn, saveMutation.isPending && styles.btnDisabled]}
        onPress={() => saveMutation.mutate()}
        disabled={saveMutation.isPending}
        accessibilityRole="button"
        accessibilityLabel="تأكيد الحي"
        accessibilityState={{ disabled: saveMutation.isPending }}
      >
        {saveMutation.isPending ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryBtnText}>تأكيد</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.changeBtn}
        onPress={handleChange}
        disabled={saveMutation.isPending}
        accessibilityRole="button"
        accessibilityLabel="تغيير الحي"
      >
        <Text style={styles.changeBtnText}>تغيير</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    direction: 'rtl',
  },
  icon: {
    fontSize: 64,
    marginBottom: spacing.md,
  },
  title: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 26,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    height: 52,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  btnDisabled: { opacity: 0.6 },
  primaryBtnText: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 17,
    color: '#fff',
  },
  changeBtn: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeBtnText: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 15,
    color: colors.primary,
  },
  skeletonTitle: { marginBottom: spacing.sm },
  skeletonSub: { marginBottom: spacing.xl },
  skeletonBtn: { borderRadius: 12 },
})
