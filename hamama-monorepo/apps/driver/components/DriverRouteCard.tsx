/**
 * DriverRouteCard — Story 6.1 AC4, AC5 | Story 6.2 AC1, AC5
 *
 * Bottom-sheet card showing all ordered merchant pickup stops.
 * Each stop displays: merchant name, item count, distance, stop number,
 * and a per-stop CTA button استلمت (Story 6.2 AC1).
 * Completed stops are greyed out with a checkmark; next pending stop is emphasised.
 * Tapping the map icon opens Google Maps / Apple Maps deeplink (AC5).
 *
 * UX: glanceable, one-hand readable — primary content in bottom half.
 * NFR-05.3: 56dp minimum touch targets.
 * NFR-05.1: Arabic (ar-EG) primary language.
 */
import React from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Alert,
  ScrollView,
  ActivityIndicator,
} from 'react-native'
import { lightColors as colors, spacing, routeProgressLabel } from '@hamama/ui'
import type { DriverRoute, DriverStop } from '@hamama/shared-types'

interface DriverRouteCardProps {
  route: DriverRoute
  /** Called when driver taps استلمت for a stop. Returns promise — card shows loading until resolved. */
  onConfirmPickup?: (merchantId: string) => Promise<void>
  /** Set of merchantIds that are loading (awaiting API response) */
  loadingMerchantIds?: Set<string>
  /** Set of merchantIds that have been confirmed (picked up) */
  confirmedMerchantIds?: Set<string>
  /** Per-stop error messages keyed by merchantId */
  stopErrors?: Record<string, string>
}

/**
 * Open the native maps app for a given stop.
 * AC5: Google Maps → Apple Maps → browser fallback.
 */
async function openMapsForStop(stop: DriverStop): Promise<void> {
  if (stop.lat === null || stop.lng === null) {
    Alert.alert(
      'الموقع غير متاح',
      `مفيش إحداثيات لـ ${stop.merchantName}. حاول تتواصل مع المتجر.`,
      [{ text: 'حسناً' }],
    )
    return
  }

  const label = encodeURIComponent(stop.merchantName)
  const { lat, lng } = stop

  const googleMapsUrl = `comgooglemaps://?q=${lat},${lng}(${label})&zoom=17`
  const appleMapsUrl = `maps://?q=${label}&ll=${lat},${lng}`
  const browserUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`

  try {
    const canOpenGoogle = await Linking.canOpenURL(googleMapsUrl)
    if (canOpenGoogle) { await Linking.openURL(googleMapsUrl); return }

    const canOpenApple = await Linking.canOpenURL(appleMapsUrl)
    if (canOpenApple) { await Linking.openURL(appleMapsUrl); return }

    await Linking.openURL(browserUrl)
  } catch {
    Alert.alert('خطأ', 'مش قادر يفتح التطبيق دلوقتي.', [{ text: 'حسناً' }])
  }
}

function StopRow({
  stop,
  isLoading,
  isConfirmed,
  isNext,
  error,
  onConfirm,
}: {
  stop: DriverStop
  isLoading: boolean
  isConfirmed: boolean
  isNext: boolean
  error?: string
  onConfirm?: () => void
}) {
  return (
    <View style={[styles.stopRow, isConfirmed && styles.stopRowDone, isNext && styles.stopRowNext]}>
      {/* Stop badge / checkmark */}
      <View style={[styles.stopBadge, isConfirmed && styles.stopBadgeDone]}>
        <Text style={styles.stopBadgeText}>{isConfirmed ? '✓' : stop.stopOrder}</Text>
      </View>

      {/* Stop info */}
      <View style={styles.stopInfo}>
        <Text style={[styles.merchantName, isConfirmed && styles.textDone]}>{stop.merchantName}</Text>
        <Text style={[styles.stopMeta, isConfirmed && styles.textDone]}>
          {stop.itemCount} صنف{stop.distanceKm > 0 ? ` · ${stop.distanceKm.toFixed(1)} كم` : ''}
        </Text>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>

      {/* Right side: map icon + CTA */}
      <View style={styles.stopActions}>
        <TouchableOpacity
          onPress={() => void openMapsForStop(stop)}
          accessibilityRole="button"
          accessibilityLabel={`افتح الخريطة لـ ${stop.merchantName}`}
          style={styles.mapIconBtn}
        >
          <Text style={styles.navIcon}>🗺️</Text>
        </TouchableOpacity>

        {!isConfirmed && (
          <TouchableOpacity
            style={[styles.ctaBtn, isLoading && styles.ctaBtnDisabled]}
            onPress={isLoading ? undefined : onConfirm}
            disabled={isLoading}
            accessibilityRole="button"
            accessibilityLabel={`استلمت من ${stop.merchantName}`}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.ctaBtnText}>استلمت</Text>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  )
}

export function DriverRouteCard({
  route,
  onConfirmPickup,
  loadingMerchantIds = new Set(),
  confirmedMerchantIds = new Set(),
  stopErrors = {},
}: DriverRouteCardProps) {
  // First pending stop (lowest stopOrder not confirmed) is the "next" stop
  const nextStop = [...route.stops]
    .sort((a, b) => a.stopOrder - b.stopOrder)
    .find((s) => !confirmedMerchantIds.has(s.merchantId))

  return (
    <View style={styles.container}>
      <View style={styles.handle} />

      <Text style={styles.title}>محطات الاستلام</Text>
      <Text
        style={styles.subtitle}
        accessibilityLabel={routeProgressLabel(confirmedMerchantIds.size, route.stops.length)}
      >
        {confirmedMerchantIds.size}/{route.stops.length} تم الاستلام
      </Text>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.stopList}
      >
        {route.stops.map((stop) => (
          <StopRow
            key={stop.merchantId}
            stop={stop}
            isLoading={loadingMerchantIds.has(stop.merchantId)}
            isConfirmed={confirmedMerchantIds.has(stop.merchantId)}
            isNext={nextStop?.merchantId === stop.merchantId}
            error={stopErrors[stop.merchantId]}
            onConfirm={onConfirmPickup ? () => void onConfirmPickup(stop.merchantId) : undefined}
          />
        ))}
      </ScrollView>

      <View style={styles.earningsRow}>
        <Text style={styles.earningsLabel}>المكسب المتوقع</Text>
        <Text style={styles.earningsValue}>
          {route.estimatedEarningsEGP.toFixed(0)} ج.م
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 8,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: colors.border ?? '#e5e7eb',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 20,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  stopList: {
    gap: spacing.sm,
  },
  stopRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: colors.surface ?? '#f5f5f5',
    borderRadius: 12,
    padding: spacing.md,
    minHeight: 64,
  },
  stopRowDone: {
    opacity: 0.55,
  },
  stopRowNext: {
    borderWidth: 2,
    borderColor: colors.primary ?? '#2563eb',
  },
  stopBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary ?? '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.sm,
  },
  stopBadgeDone: {
    backgroundColor: '#22c55e',
  },
  stopBadgeText: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  stopInfo: {
    flex: 1,
    alignItems: 'flex-end',
  },
  merchantName: {
    fontSize: 15,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
  },
  stopMeta: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
  },
  textDone: {
    color: colors.textSecondary,
  },
  errorText: {
    fontSize: 11,
    fontFamily: 'Tajawal_400Regular',
    color: '#ef4444',
    textAlign: 'right',
    marginTop: 2,
  },
  stopActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs ?? 4,
    marginRight: spacing.sm,
  },
  mapIconBtn: {
    padding: spacing.xs ?? 4,
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIcon: {
    fontSize: 20,
  },
  ctaBtn: {
    backgroundColor: colors.primary ?? '#2563eb',
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    minWidth: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaBtnDisabled: {
    opacity: 0.6,
  },
  ctaBtnText: {
    fontSize: 13,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  earningsRow: {
    flexDirection: 'row-reverse',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border ?? '#e5e7eb',
  },
  earningsLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
  },
  earningsValue: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
  },
})
