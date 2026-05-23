/**
 * Hamama Design System — SkeletonPlaceholder
 * Source: ux-design-specification.md UX-DR21
 *
 * Animated shimmer skeleton for loading states.
 * Use INSTEAD of CircularProgressIndicator (ActivityIndicator) for list/grid loading.
 * ActivityIndicator is ONLY for button/point-action loading states.
 */

import React, { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View, ViewStyle, DimensionValue } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { AppTheme } from '../theme'
import { useAccessibilityPreferences } from '../context/AccessibilityContext'

interface SkeletonPlaceholderProps {
  /** Width of the skeleton element */
  width: DimensionValue
  /** Height of the skeleton element */
  height: number
  /** Border radius — defaults to AppTheme.spacing.sm (8) */
  borderRadius?: number
  /** Optional additional container style */
  style?: ViewStyle
}

/**
 * Animated shimmer skeleton placeholder.
 * Shows a warm cream to light amber shimmer animation while content loads.
 */
export function SkeletonPlaceholder({
  width,
  height,
  borderRadius = AppTheme.spacing.sm,
  style,
}: SkeletonPlaceholderProps) {
  const shimmerAnim = useRef(new Animated.Value(0)).current
  const { preferences } = useAccessibilityPreferences()

  useEffect(() => {
    // AC4 Story 10.1 — skip animation when reduce-motion is enabled
    if (preferences.reduceMotion) {
      shimmerAnim.setValue(0.7)
      return
    }
    Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    ).start()
  }, [shimmerAnim, preferences.reduceMotion])

  const opacity = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.4, 1],
  })

  return (
    <View style={[{ width, height, borderRadius, overflow: 'hidden' }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
        <LinearGradient
          // Warm cream shimmer — Hamama palette
          colors={[
            AppTheme.colors.background,
            AppTheme.colors.surface,
            AppTheme.colors.background,
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  )
}
