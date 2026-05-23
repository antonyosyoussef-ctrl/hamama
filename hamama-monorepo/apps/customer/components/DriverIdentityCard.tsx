/**
 * DriverIdentityCard — Story 7.1
 *
 * Shows driver first name, profile photo (or default avatar with initial),
 * vehicle description, rating, Star/VIP badge, and a masked-call button.
 *
 * AC1: identity card with name, photo, vehicle, rating, badge.
 * AC2: call button that uses masked contact / fallback note.
 * AC3: default avatar with driver's first initial when no photo uploaded.
 * AC4: only customer-safe fields — no phone, no National ID.
 */
import React, { useState } from 'react'
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native'
import { lightColors as colors, spacing } from '@hamama/ui'
import type { CustomerDriverIdentityCard } from '@hamama/shared-types'

// ── Colour aliases ────────────────────────────────────────────────────────────
const TERRACOTTA_GOLD = '#C17D3C'
const STAR_AMBER = '#F5A623'
const VIP_PURPLE = '#7B4FBF'
const SURFACE = '#FFF3E0'
const TEXT_PRIMARY = '#2C1810'
const TEXT_SECONDARY = '#6B4C35'
const SURFACE_VARIANT = '#F5E8D5'
const CALL_GREEN = '#3A7C52'

interface DriverIdentityCardProps {
  identity: CustomerDriverIdentityCard
  /** Called when the customer taps the call button. Receives masked info from backend. */
  onCallPress: () => void
  /** True while the call info is being fetched */
  isCallLoading?: boolean
}

export function DriverIdentityCard({
  identity,
  onCallPress,
  isCallLoading = false,
}: DriverIdentityCardProps) {
  const { firstName, photoUrl, vehicleDescription, rating, badge, tier } = identity

  // ── Avatar ──────────────────────────────────────────────────────────────────
  const initial = firstName.trim().charAt(0).toUpperCase() || '؟'
  const [photoError, setPhotoError] = useState(false)
  const showDefaultAvatar = !photoUrl || photoError

  // ── Badge pill ──────────────────────────────────────────────────────────────
  const showBadge = badge?.isVisible && tier !== 'standard'
  const badgeColor = tier === 'vip' ? VIP_PURPLE : STAR_AMBER
  const badgeLabel = badge?.label ?? (tier === 'vip' ? 'سائق VIP' : 'سائق نجمة')

  // ── Star rating display ─────────────────────────────────────────────────────
  function renderStars(value: number) {
    const full = Math.floor(value)
    const stars = []
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Text key={i} style={[styles.star, i <= full ? styles.starFilled : styles.starEmpty]}>
          ★
        </Text>,
      )
    }
    return stars
  }

  return (
    <View
      style={styles.card}
      accessibilityLabel={`السائق ${firstName}`}
      accessibilityRole="none"
    >
      {/* Header row: avatar + name + badge */}
      <View style={styles.headerRow}>
        {/* Avatar */}
        {showDefaultAvatar ? (
          <View
            style={styles.avatarDefault}
            accessibilityLabel={`أول حرف من اسم السائق: ${initial}`}
          >
            <Text style={styles.avatarInitial}>{initial}</Text>
          </View>
        ) : (
          <Image
            source={{ uri: photoUrl! }}
            style={styles.avatarImage}
            onError={() => setPhotoError(true)}
            accessibilityLabel={`صورة السائق ${firstName}`}
          />
        )}

        {/* Name + badge column */}
        <View style={styles.nameColumn}>
          <Text style={styles.driverName} numberOfLines={1}>
            {firstName || 'السائق'}
          </Text>

          {showBadge && (
            <View style={[styles.badgePill, { backgroundColor: badgeColor }]}>
              <Text style={styles.badgeText}>{badgeLabel}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Vehicle description */}
      {vehicleDescription ? (
        <View style={styles.infoRow}>
          <Text style={styles.infoIcon}>🛵</Text>
          <Text style={styles.infoText} numberOfLines={1}>
            {vehicleDescription}
          </Text>
        </View>
      ) : null}

      {/* Rating */}
      {rating !== null ? (
        <View style={styles.infoRow} accessibilityLabel={`تقييم السائق ${rating.toFixed(1)} من 5`}>
          <View style={styles.starsRow}>{renderStars(rating)}</View>
          <Text style={styles.ratingValue}>{rating.toFixed(1)}</Text>
        </View>
      ) : null}

      {/* Call button — AC2 */}
      <TouchableOpacity
        style={[styles.callButton, isCallLoading && styles.callButtonDisabled]}
        onPress={onCallPress}
        disabled={isCallLoading}
        accessibilityLabel="اتصل بالسائق"
        accessibilityRole="button"
      >
        {isCallLoading ? (
          <ActivityIndicator size="small" color={colors.onPrimary} />
        ) : (
          <>
            <Text style={styles.callIcon}>📞</Text>
            <Text style={styles.callButtonText}>اتصل بالسائق</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  card: {
    backgroundColor: SURFACE,
    borderRadius: 16,
    padding: spacing.md,
    marginBottom: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  avatarDefault: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: TERRACOTTA_GOLD,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: spacing.md,
  },
  avatarInitial: {
    color: '#FFFFFF',
    fontSize: 22,
    fontFamily: 'Tajawal-Bold',
  },
  avatarImage: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginEnd: spacing.md,
    backgroundColor: SURFACE_VARIANT, // placeholder while loading
  },
  nameColumn: {
    flex: 1,
  },
  driverName: {
    fontSize: 17,
    fontFamily: 'Tajawal-Bold',
    color: TEXT_PRIMARY,
    marginBottom: 4,
  },
  badgePill: {
    alignSelf: 'flex-start',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: 'Tajawal-Bold',
    color: '#FFFFFF',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  infoIcon: {
    fontSize: 14,
    marginEnd: 6,
  },
  infoText: {
    fontSize: 13,
    fontFamily: 'Tajawal-Regular',
    color: TEXT_SECONDARY,
    flex: 1,
  },
  starsRow: {
    flexDirection: 'row',
    marginEnd: 6,
  },
  star: {
    fontSize: 14,
  },
  starFilled: {
    color: STAR_AMBER,
  },
  starEmpty: {
    color: '#BDBDBD',
  },
  ratingValue: {
    fontSize: 13,
    fontFamily: 'Tajawal-Medium',
    color: TEXT_SECONDARY,
  },
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CALL_GREEN,
    borderRadius: 12,
    paddingVertical: 10,
    marginTop: spacing.sm,
    minHeight: 44, // NFR-05.3: 44dp touch target
  },
  callButtonDisabled: {
    opacity: 0.6,
  },
  callIcon: {
    fontSize: 16,
    marginEnd: 8,
  },
  callButtonText: {
    fontSize: 15,
    fontFamily: 'Tajawal-Bold',
    color: '#FFFFFF',
  },
})
