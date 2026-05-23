/**
 * Driver Route Screen — Story 6.1 AC4, AC5
 *
 * Displayed after the driver accepts an assignment (taps قبول on AssignmentCard).
 * Shows all merchant pickup stops on a DriverRouteCard bottom sheet.
 *
 * Route data is passed via Expo Router params (serialized JSON).
 * Maps deeplink is handled inside DriverRouteCard.
 *
 * NFR-05.1: Arabic (ar-EG) primary language.
 */
import React, { useState, useCallback } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import { DriverRouteCard } from '../../components/DriverRouteCard'
import type { DriverRoute } from '@hamama/shared-types'
import { confirmPickup } from '@hamama/api-client'
import { getAuth } from 'firebase/auth'
import { useLocationPush } from '../../hooks/useLocationPush'

export default function DriverRouteScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{ route: string }>()
  const [loadingMerchantIds, setLoadingMerchantIds] = useState<Set<string>>(new Set())
  const [confirmedMerchantIds, setConfirmedMerchantIds] = useState<Set<string>>(new Set())
  const [stopErrors, setStopErrors] = useState<Record<string, string>>({})
  const [allPickupsConfirmed, setAllPickupsConfirmed] = useState(false)

  // Story 13-1: Push GPS location every ~5 s while order is in picked_up state.
  // Stops automatically when allPickupsConfirmed (order moves to delivered).
  useLocationPush({
    orderId: route?.orderId ?? null,
    orderStatus: allPickupsConfirmed ? 'delivered' : 'picked_up',
  })

  let route: DriverRoute | null = null
  try {
    route = params.route ? (JSON.parse(params.route) as DriverRoute) : null
  } catch {
    route = null
  }

  if (!route) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>حصل خطأ في تحميل المسار.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="زر الرجوع">
          <Text style={styles.backBtnText}>رجوع</Text>
        </TouchableOpacity>
      </View>
    )
  }
  
  const handleConfirmPickup = useCallback(async (merchantId: string) => {
    if (!route) return
    setLoadingMerchantIds((prev) => new Set(prev).add(merchantId))
    setStopErrors((prev) => { const next = { ...prev }; delete next[merchantId]; return next })
    try {
      const auth = getAuth()
      const idToken = await auth.currentUser?.getIdToken()
      if (!idToken) throw new Error('Not authenticated')
      const result = await confirmPickup(idToken, route.orderId, merchantId)
      setConfirmedMerchantIds((prev) => new Set(prev).add(merchantId))
      if (result.remainingStops === 0) {
        setAllPickupsConfirmed(true)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'حصل خطأ، حاول تاني'
      setStopErrors((prev) => ({ ...prev, [merchantId]: msg }))
    } finally {
      setLoadingMerchantIds((prev) => { const next = new Set(prev); next.delete(merchantId); return next })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.route])

  return (
    <View style={styles.container}>
      {/* Map placeholder — future story will render a real map here */}
      <View style={styles.mapPlaceholder}>
        <Text style={styles.mapPlaceholderIcon}>🗺️</Text>
        <Text style={styles.mapPlaceholderText}>الخريطة هتكون هنا</Text>
      </View>

      {/* Deliver button — shown when all pickups are confirmed */}
      {allPickupsConfirmed && (
        <View style={styles.deliverBanner}>
          <TouchableOpacity
            style={styles.deliverBtn}
            onPress={() =>
              router.push({
                pathname: '/(home)/deliver',
                params: { orderId: route!.orderId },
              })
            }
            accessibilityRole="button"
            accessibilityLabel="تسليم الطلب"
            accessibilityHint="يفتح شاشة تصوير دليل التسليم"
          >
            <Text style={styles.deliverBtnText}>📸 تسليم الطلب</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Bottom sheet with ordered stops */}
      <View style={styles.bottomSheet}>
        <DriverRouteCard
          route={route}
          onConfirmPickup={handleConfirmPickup}
          loadingMerchantIds={loadingMerchantIds}
          confirmedMerchantIds={confirmedMerchantIds}
          stopErrors={stopErrors}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  mapPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e8f4e8',
  },
  mapPlaceholderIcon: {
    fontSize: 64,
    marginBottom: spacing.sm,
  },
  mapPlaceholderText: {
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.background,
  },
  errorText: {
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  backBtn: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.primary ?? '#2563eb',
    borderRadius: 10,
  },
  backBtnText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  deliverBanner: {
    position: 'absolute',
    top: spacing.lg,
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 10,
  },
  deliverBtn: {
    backgroundColor: '#16a34a',
    paddingVertical: spacing.md,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  deliverBtnText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
})
