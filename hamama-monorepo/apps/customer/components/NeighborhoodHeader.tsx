/**
 * NeighborhoodHeader — Story 3.1 AC2 & AC4
 *
 * Displays the customer's current neighborhood in the home screen header.
 * Tapping opens the GPS picker modal (/(home)/gps-picker).
 *
 * States:
 *   - Loading:  skeleton placeholder while neighborhood data is unavailable
 *   - Loaded:   neighborhood name + active shop count
 *   - Offline:  last cached neighborhood + offline indicator
 *
 * Props:
 *   - compact: boolean — true for sub-header, false for home hero banner
 *
 * NFR-05.1: Full Arabic (ar-EG), RTL.
 * NFR-05.3: Minimum touch target 48dp.
 */
import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import NetInfo from '@react-native-community/netinfo'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing, SkeletonPlaceholder } from '@hamama/ui'
import { useLocationStore } from '../stores/location.store'

interface NeighborhoodHeaderProps {
  compact?: boolean
}

export function NeighborhoodHeader({ compact = false }: NeighborhoodHeaderProps) {
  const router = useRouter()
  const neighborhoodId = useLocationStore((s) => s.neighborhoodId)
  const neighborhoodName = useLocationStore((s) => s.neighborhoodName)
  const activeShopCount = useLocationStore((s) => s.activeShopCount)
  const [isOnline, setIsOnline] = React.useState(true)

  React.useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsOnline(state.isConnected ?? true)
    })
    return unsubscribe
  }, [])

  function handlePress() {
    router.push('/(home)/gps-picker' as never)
  }

  // Loading state — neighborhood not yet set
  if (!neighborhoodId) {
    return (
      <View style={[styles.container, compact && styles.containerCompact]}>
        <SkeletonPlaceholder
          width={160}
          height={compact ? 20 : 26}
          style={styles.skeleton}
        />
        <SkeletonPlaceholder width={100} height={14} style={styles.skeletonSub} />
      </View>
    )
  }

  return (
    <TouchableOpacity
      style={[styles.container, compact && styles.containerCompact]}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`حيك: ${neighborhoodName} — اضغط لتغييره`}
    >
      <View style={styles.row}>
        <Text style={styles.pinIcon}>📍</Text>
        <View style={styles.textGroup}>
          <Text
            style={[styles.name, compact && styles.nameCompact]}
            numberOfLines={1}
          >
            {neighborhoodName}
          </Text>
          {!compact && activeShopCount != null && (
            <Text style={styles.shopCount}>
              {activeShopCount > 0
                ? `${activeShopCount} محل`
                : 'مفيش محلات دلوقتي'}
            </Text>
          )}
        </View>
        {!isOnline && (
          <Text style={styles.offlineIcon} accessibilityLabel="بدون إنترنت">
            📵
          </Text>
        )}
        <Text style={styles.chevron}>›</Text>
      </View>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 64,
    justifyContent: 'center',
  },
  containerCompact: {
    paddingVertical: spacing.sm,
    minHeight: 48,
  },
  row: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  pinIcon: {
    fontSize: 18,
    marginLeft: spacing.xs,
  },
  textGroup: {
    flex: 1,
    alignItems: 'flex-end',
  },
  name: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 18,
    color: colors.text,
    textAlign: 'right',
  },
  nameCompact: {
    fontSize: 15,
  },
  shopCount: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'right',
    marginTop: 2,
  },
  offlineIcon: {
    fontSize: 16,
    marginLeft: spacing.sm,
  },
  chevron: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 22,
    color: colors.textSecondary,
    marginRight: spacing.xs,
  },
  skeleton: { alignSelf: 'flex-end', marginBottom: 4 },
  skeletonSub: { alignSelf: 'flex-end' },
})
