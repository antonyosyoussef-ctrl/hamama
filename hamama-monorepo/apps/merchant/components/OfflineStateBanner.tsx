/**
 * OfflineStateBanner — Story 5.4: Offline Order Queue with Auto-Sync
 *
 * Appears at the top of orders screens to indicate offline state, active sync,
 * or sync completion. Does not obscure tabs or primary order actions.
 *
 * AC2: "أنت offline - الأوردرات بتتحفظ محلياً" with queue count when offline.
 * AC6: "تمت المزامنة" shown briefly after successful sync.
 */
import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { lightColors as colors, spacing } from '@hamama/ui'
import type { SyncState } from '../lib/use-offline-sync'

interface OfflineStateBannerProps {
  syncState: SyncState
  pendingCount: number
}

export function OfflineStateBanner({
  syncState,
  pendingCount,
}: OfflineStateBannerProps) {
  if (syncState === 'idle') return null

  const isOffline = syncState === 'offline'
  const isSyncing = syncState === 'syncing'

  const backgroundColor = isOffline
    ? '#B45309' // Warm amber-brown — offline warning
    : isSyncing
    ? '#1D4ED8' // Blue — syncing
    : colors.success // Green — synced

  const message = isOffline
    ? `أنت offline - الأوردرات بتتحفظ محلياً${pendingCount > 0 ? ` (${pendingCount})` : ''}`
    : isSyncing
    ? 'جاري المزامنة...'
    : 'تمت المزامنة ✓'

  return (
    <View
      style={[styles.banner, { backgroundColor }]}
      accessibilityLiveRegion="polite"
      accessibilityLabel={message}
      testID="offline-state-banner"
    >
      <Text style={styles.text}>{message}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  banner: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
  },
  text: {
    fontFamily: 'Tajawal_500Medium',
    fontSize: 13,
    color: '#FFFFFF',
    textAlign: 'center',
  },
})
