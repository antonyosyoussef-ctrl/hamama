/**
 * GPSLocationPicker — Story 3.1 AC4 + Story 3.2 AC1
 *
 * Interactive map component allowing customers to drag a marker to set their
 * delivery location. After dragging, the nearest neighborhood is resolved via API.
 *
 * Two modes:
 *   1. Default (onDismiss only): saves address internally as default and dismisses
 *   2. Picker (onConfirmLocation provided): returns GPS data to caller without saving
 *
 * NFR-05.1: Arabic UI, RTL layout.
 * NFR-05.3: Minimum touch target 48dp.
 */
import React, { useState, useRef, useCallback } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native'
import MapView, { Marker, PROVIDER_GOOGLE, type Region } from 'react-native-maps'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import {
  getNearestNeighborhood,
  saveCustomerAddress,
  type NearestNeighborhoodResponse,
} from '@hamama/api-client'
import { useLocationStore } from '../stores/location.store'
import { useLocationOnce } from '../hooks/use-location'

export interface ConfirmedLocation {
  lat: number
  lng: number
  neighborhoodId: string
  displayNameAr: string
}

interface GPSLocationPickerProps {
  onDismiss: () => void
  /** When provided, returns GPS data to caller instead of saving address internally. Story 3.2 AC1. */
  onConfirmLocation?: (data: ConfirmedLocation) => void
}

const DEBOUNCE_MS = 500

export function GPSLocationPicker({ onDismiss, onConfirmLocation }: GPSLocationPickerProps) {
  const { lat: storedLat, lng: storedLng, neighborhoodName } = useLocationStore()
  const setNeighborhood = useLocationStore((s) => s.setNeighborhood)

  const initialLat = storedLat ?? 30.0444 // Cairo center fallback
  const initialLng = storedLng ?? 31.2357

  const [markerLat, setMarkerLat] = useState(initialLat)
  const [markerLng, setMarkerLng] = useState(initialLng)
  const [resolvedNeighborhood, setResolvedNeighborhood] = useState<NearestNeighborhoodResponse | null>(null)
  const [resolving, setResolving] = useState(false)
  const [resolveError, setResolveError] = useState(false)
  const [saving, setSaving] = useState(false)
  const [locating, setLocating] = useState(false)

  const mapRef = useRef<MapView>(null)
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const resolveNeighborhood = useCallback(async (lat: number, lng: number) => {
    setResolving(true)
    setResolveError(false)
    try {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      const result = await getNearestNeighborhood(idToken, lat, lng)
      setResolvedNeighborhood(result)
    } catch {
      setResolveError(true)
      setResolvedNeighborhood(null)
    } finally {
      setResolving(false)
    }
  }, [])

  function handleMarkerDragEnd(coordinate: { latitude: number; longitude: number }) {
    const { latitude, longitude } = coordinate
    setMarkerLat(latitude)
    setMarkerLng(longitude)

    // Debounce API call to avoid excess requests while dragging
    if (debounceTimer.current) clearTimeout(debounceTimer.current)
    debounceTimer.current = setTimeout(() => {
      void resolveNeighborhood(latitude, longitude)
    }, DEBOUNCE_MS)
  }

  async function handleUseMyLocation() {
    setLocating(true)
    try {
      const location = await useLocationOnce()
      if (location.granted && location.lat !== null && location.lng !== null) {
        const lat = location.lat
        const lng = location.lng
        setMarkerLat(lat)
        setMarkerLng(lng)
        mapRef.current?.animateToRegion({
          latitude: lat,
          longitude: lng,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        })
        void resolveNeighborhood(lat, lng)
      } else {
        Alert.alert('تنبيه', 'مش قادر يحدد موقعك — تأكد من تفعيل خدمة الموقع')
      }
    } finally {
      setLocating(false)
    }
  }

  async function handleConfirm() {
    if (!resolvedNeighborhood) return

    // Dual mode: if onConfirmLocation is provided, return data without saving
    if (onConfirmLocation) {
      onConfirmLocation({
        lat: markerLat,
        lng: markerLng,
        neighborhoodId: resolvedNeighborhood.id,
        displayNameAr: resolvedNeighborhood.displayNameAr,
      })
      onDismiss()
      return
    }

    // Default mode: save address internally as default
    setSaving(true)
    try {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      await saveCustomerAddress(idToken, {
        lat: markerLat,
        lng: markerLng,
        neighborhoodId: resolvedNeighborhood.id,
        isDefault: true,
      })
      setNeighborhood(
        {
          id: resolvedNeighborhood.id,
          displayNameAr: resolvedNeighborhood.displayNameAr,
          activeShopCount: resolvedNeighborhood.activeShopCount,
        },
        markerLat,
        markerLng,
      )
      onDismiss()
    } catch {
      Alert.alert('خطأ', 'مش قادر يحفظ موقعك — حاول مرة أخرى')
    } finally {
      setSaving(false)
    }
  }

  const initialRegion: Region = {
    latitude: initialLat,
    longitude: initialLng,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  }

  const canConfirm = resolvedNeighborhood !== null && !resolving && !saving

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={PROVIDER_GOOGLE}
        initialRegion={initialRegion}
        showsUserLocation
        showsMyLocationButton={false}
      >
        <Marker
          coordinate={{ latitude: markerLat, longitude: markerLng }}
          draggable
          onDragEnd={(e) => handleMarkerDragEnd(e.nativeEvent.coordinate)}
          title={resolvedNeighborhood?.displayNameAr ?? 'اسحب لتحديد موقعك'}
          pinColor={colors.primary}
        />
      </MapView>

      {/* Bottom sheet */}
      <View style={styles.sheet}>
        {resolving && (
          <ActivityIndicator
            size="small"
            color={colors.primary}
            style={styles.resolveLoader}
          />
        )}

        {!resolving && resolveError && (
          <Text style={styles.errorText}>المنطقة دي مش متاحة — جرب مكان تاني</Text>
        )}

        {!resolving && resolvedNeighborhood && (
          <View style={styles.neighborhoodRow}>
            <Text style={styles.pinIcon}>📍</Text>
            <Text style={styles.neighborhoodName} numberOfLines={1}>
              {resolvedNeighborhood.displayNameAr}
            </Text>
          </View>
        )}

        {!resolving && !resolvedNeighborhood && !resolveError && neighborhoodName && (
          <Text style={styles.hintText}>اسحب الماركر لتحديد موقعك</Text>
        )}

        <TouchableOpacity
          style={styles.myLocationBtn}
          onPress={() => void handleUseMyLocation()}
          disabled={locating || saving}
          accessibilityRole="button"
          accessibilityLabel="استخدم موقعي الحالي"
        >
          {locating ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text style={styles.myLocationText}>📡 استخدم موقعي الحالي</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.confirmBtn, !canConfirm && styles.confirmBtnDisabled]}
          onPress={() => void handleConfirm()}
          disabled={!canConfirm}
          accessibilityRole="button"
          accessibilityLabel="تأكيد الموقع"
          accessibilityState={{ disabled: !canConfirm }}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.confirmBtnText}>تأكيد الموقع</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  sheet: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  resolveLoader: { marginBottom: spacing.sm },
  errorText: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 14,
    color: colors.error,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  neighborhoodRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  pinIcon: { fontSize: 18, marginLeft: spacing.xs },
  neighborhoodName: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 18,
    color: colors.text,
    flex: 1,
    textAlign: 'right',
  },
  hintText: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  myLocationBtn: {
    height: 48,
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  myLocationText: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 15,
    color: colors.primary,
  },
  confirmBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnDisabled: { opacity: 0.4 },
  confirmBtnText: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 17,
    color: '#fff',
  },
})
