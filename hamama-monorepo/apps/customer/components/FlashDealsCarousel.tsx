/**
 * FlashDealsCarousel — Story 11.5: عروض فلاش
 *
 * Horizontal scrollable list of active flash deals.
 * Each card shows: product name, original price (strikethrough),
 * deal price, discount %, and a live countdown to expiry.
 */
import React, { useEffect, useState, useCallback } from 'react'
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
} from 'react-native'
import { lightColors as colors, spacing } from '@hamama/ui'
import type { FlashDealApiItem } from '@hamama/api-client'

interface FlashDealsCarouselProps {
  deals: FlashDealApiItem[]
}

function formatCountdown(expiresAt: string): string {
  const msLeft = new Date(expiresAt).getTime() - Date.now()
  if (msLeft <= 0) return 'انتهى'
  const totalSeconds = Math.floor(msLeft / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function FlashDealCard({ deal }: { deal: FlashDealApiItem }) {
  const [countdown, setCountdown] = useState(() => formatCountdown(deal.expiresAt))

  const tick = useCallback(() => {
    setCountdown(formatCountdown(deal.expiresAt))
  }, [deal.expiresAt])

  useEffect(() => {
    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [tick])

  return (
    <View style={styles.card} testID={`flash-deal-card-${deal.id}`}>
      {/* Discount badge */}
      <View style={styles.badge}>
        <Text style={styles.badgeText}>🔥 -{deal.discountPercent}%</Text>
      </View>

      {/* Product name */}
      <Text style={styles.productName} numberOfLines={2}>{deal.productName}</Text>

      {/* Prices */}
      <View style={styles.priceRow}>
        <Text style={styles.dealPrice}>{deal.dealPrice.toFixed(2)} ج.م</Text>
        <Text style={styles.originalPrice}>{deal.originalPrice.toFixed(2)}</Text>
      </View>

      {/* Countdown */}
      <View style={styles.countdownRow}>
        <Text style={styles.countdownLabel}>ينتهي بعد</Text>
        <Text
          style={styles.countdown}
          accessibilityLabel={`ينتهي بعد ${countdown}`}
          testID={`countdown-${deal.id}`}
        >
          {countdown}
        </Text>
      </View>

      {/* Optional note */}
      {deal.note && (
        <Text style={styles.note} numberOfLines={1}>{deal.note}</Text>
      )}
    </View>
  )
}

export function FlashDealsCarousel({ deals }: FlashDealsCarouselProps) {
  if (deals.length === 0) return null

  return (
    <View style={styles.container} testID="flash-deals-carousel">
      <Text style={styles.sectionTitle}>عروض فلاش 🔥</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        accessibilityLabel="عروض فلاش النشطة"
      >
        {deals.map((deal) => (
          <FlashDealCard key={deal.id} deal={deal} />
        ))}
      </ScrollView>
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
    color: '#E65100',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    textAlign: 'right',
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  card: {
    width: 180,
    backgroundColor: '#FFF8E1',
    borderRadius: 14,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#FFD54F',
    position: 'relative',
    overflow: 'hidden',
  },
  badge: {
    alignSelf: 'flex-end',
    backgroundColor: '#FF6D00',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: spacing.xs,
  },
  badgeText: {
    fontSize: 12,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  productName: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: '#333',
    textAlign: 'right',
    marginBottom: spacing.xs,
    minHeight: 36,
  },
  priceRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    marginBottom: spacing.xs,
  },
  dealPrice: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#E65100',
  },
  originalPrice: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: '#999',
    textDecorationLine: 'line-through',
  },
  countdownRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.xs,
  },
  countdownLabel: {
    fontSize: 11,
    fontFamily: 'Tajawal_400Regular',
    color: '#888',
  },
  countdown: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: '#D32F2F',
  },
  note: {
    fontSize: 11,
    fontFamily: 'Tajawal_400Regular',
    color: '#777',
    textAlign: 'right',
    marginTop: 4,
    fontStyle: 'italic',
  },
})
