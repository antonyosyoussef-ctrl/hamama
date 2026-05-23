/**
 * TrackMapScreen — Story 13-1: Real-time Driver GPS Map
 *
 * Displays a full-screen react-native-maps MapView with:
 *   - Driver pin (animated as position updates)
 *   - Delivery address pin
 *   - ETA badge at top: "وصول خلال N دقيقة"
 *   - Skeleton fallback when driver location is stale/unavailable
 *
 * Receives orderId and delivery lat/lng via expo-router params.
 * Polls GET /api/v1/orders/:id/driver-location every 5 seconds.
 *
 * NFR-05.1: Arabic primary language. RTL layout.
 */
import React, { useEffect, useRef, useState, useCallback } from 'react'
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  I18nManager,
} from 'react-native'
import MapView, { Marker, PROVIDER_GOOGLE, type Region } from 'react-native-maps'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { getDriverLocation } from '@hamama/api-client'
import type { DriverLocationUpdate } from '@hamama/shared-types'

const POLL_INTERVAL_MS = 5_000

// Enable RTL globally (no-op if already set at app level)
I18nManager.forceRTL(true)

export default function TrackMapScreen() {
  const router = useRouter()
  const params = useLocalSearchParams<{
    orderId: string
    deliveryLat: string
    deliveryLng: string
  }>()

  const orderId = params.orderId ?? ''
  const deliveryLat = parseFloat(params.deliveryLat ?? '30.0')
  const deliveryLng = parseFloat(params.deliveryLng ?? '31.0')

  const [driverLocation, setDriverLocation] = useState<DriverLocationUpdate | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const mapRef = useRef<MapView>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const fetchLocation = useCallback(async () => {
    const idToken = await getAuth().currentUser?.getIdToken()
    if (!idToken) return
    try {
      const data = await getDriverLocation(idToken, orderId)
      setDriverLocation(data)
      setIsLoading(false)

      if (data && mapRef.current) {
        // Animate camera to midpoint between driver and delivery address
        const midLat = (data.lat + deliveryLat) / 2
        const midLng = (data.lng + deliveryLng) / 2
        const latDelta = Math.abs(data.lat - deliveryLat) * 2 + 0.01
        const lngDelta = Math.abs(data.lng - deliveryLng) * 2 + 0.01
        const region: Region = { latitude: midLat, longitude: midLng, latitudeDelta: latDelta, longitudeDelta: lngDelta }
        mapRef.current.animateToRegion(region, 600)
      }
    } catch {
      setIsLoading(false)
    }
  }, [orderId, deliveryLat, deliveryLng])

  useEffect(() => {
    void fetchLocation()
    intervalRef.current = setInterval(() => { void fetchLocation() }, POLL_INTERVAL_MS)
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [fetchLocation])

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>جاري تحميل الخريطة...</Text>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      {/* ETA badge or skeleton */}
      <View style={styles.etaBadge}>
        {driverLocation ? (
          <Text style={styles.etaText}>
            وصول خلال{' '}
            <Text style={styles.etaMinutes}>{driverLocation.etaMinutes}</Text>{' '}
            دقيقة
          </Text>
        ) : (
          <Text style={styles.etaText}>جاري تحديد الموقع...</Text>
        )}
      </View>

      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={{
          latitude: deliveryLat,
          longitude: deliveryLng,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        accessibilityLabel="خريطة تتبع الدرايفر"
      >
        {/* Delivery address pin */}
        <Marker
          coordinate={{ latitude: deliveryLat, longitude: deliveryLng }}
          title="موقع التسليم"
          pinColor={colors.primary}
          accessibilityLabel="موقع التسليم"
        />

        {/* Driver pin — shown only when location is available */}
        {driverLocation && (
          <Marker
            coordinate={{ latitude: driverLocation.lat, longitude: driverLocation.lng }}
            title="الدرايفر"
            pinColor={colors.secondary ?? '#FF9800'}
            accessibilityLabel="موقع الدرايفر"
          />
        )}
      </MapView>

      {/* Back button */}
      <TouchableOpacity
        style={styles.backBtn}
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="رجوع"
      >
        <Text style={styles.backBtnText}>← رجوع</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    gap: spacing.md,
  },
  loadingText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  map: {
    flex: 1,
  },
  etaBadge: {
    position: 'absolute',
    top: spacing.xl,
    left: spacing.md,
    right: spacing.md,
    zIndex: 10,
    backgroundColor: colors.surface ?? '#FFFFFF',
    borderRadius: 12,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 4,
    alignItems: 'center',
  },
  etaText: {
    fontFamily: 'Tajawal-Regular',
    fontSize: 16,
    color: colors.text,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  etaMinutes: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 18,
    color: colors.primary,
  },
  backBtn: {
    position: 'absolute',
    bottom: spacing.xl,
    left: spacing.md,
    right: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: spacing.md,
    alignItems: 'center',
    zIndex: 10,
  },
  backBtnText: {
    fontFamily: 'Tajawal-Bold',
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
  },
})
