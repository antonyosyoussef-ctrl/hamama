/**
 * LiveStreamRow — Story 14-3: Live Kitchen Streaming
 *
 * AC2: Horizontally scrollable row of live merchant thumbnails.
 * Shows only when streams.length > 0.
 * Each card shows: merchant name, pulsing 🔴 dot, viewer count.
 *
 * NFR-05.1: All UI strings in Arabic (ar-EG).
 * NFR-05.3: Minimum touch target 48dp.
 */
import React, { useEffect, useRef } from 'react'
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import type { LiveStreamThumbnail } from '@hamama/shared-types'

interface LiveStreamRowProps {
  streams: LiveStreamThumbnail[]
}

function PulsingDot() {
  const opacity = useRef(new Animated.Value(1)).current

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.2,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
    )
    pulse.start()
    return () => pulse.stop()
  }, [opacity])

  return (
    <Animated.View style={[styles.pulseDot, { opacity }]} />
  )
}

function StreamThumbnailCard({ item }: { item: LiveStreamThumbnail }) {
  const router = useRouter()

  function handlePress() {
    router.push(`/(home)/watch-stream?streamId=${item.streamId}&merchantId=${item.merchantId}&merchantName=${encodeURIComponent(item.merchantName)}` as never)
  }

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`شاهد بث ${item.merchantName} مباشر، ${item.viewerCount} متفرج`}
    >
      {/* Thumbnail placeholder (replace with Image when thumbnailUrl is available) */}
      <View style={styles.thumbnail}>
        <Text style={styles.thumbnailIcon}>🍳</Text>
      </View>

      {/* Live indicator */}
      <View style={styles.liveRow}>
        <PulsingDot />
        <Text style={styles.liveLabel}>مباشر</Text>
      </View>

      {/* Merchant name */}
      <Text style={styles.merchantName} numberOfLines={1}>
        {item.merchantName}
      </Text>

      {/* Viewer count */}
      <Text style={styles.viewerCount}>👁️ {item.viewerCount}</Text>
    </TouchableOpacity>
  )
}

export function LiveStreamRow({ streams }: LiveStreamRowProps) {
  if (streams.length === 0) return null

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>مطابخ مباشرة 🔴</Text>
      <FlatList
        data={streams}
        renderItem={({ item }) => <StreamThumbnailCard item={item} />}
        keyExtractor={(item) => item.streamId}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  list: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  card: {
    width: 120,
    marginRight: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    paddingBottom: spacing.sm,
  },
  thumbnail: {
    height: 80,
    backgroundColor: '#1a1a2e',
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbnailIcon: {
    fontSize: 32,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.xs,
    gap: 4,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#dc2626',
  },
  liveLabel: {
    color: '#dc2626',
    fontSize: 11,
    fontFamily: 'Tajawal_700Bold',
  },
  merchantName: {
    color: colors.text,
    fontSize: 13,
    fontFamily: 'Tajawal_700Bold',
    paddingHorizontal: spacing.xs,
    marginTop: 2,
  },
  viewerCount: {
    color: colors.textSecondary,
    fontSize: 11,
    fontFamily: 'Tajawal_400Regular',
    paddingHorizontal: spacing.xs,
    marginTop: 2,
  },
})
