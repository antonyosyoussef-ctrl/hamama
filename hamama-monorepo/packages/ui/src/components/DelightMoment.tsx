/**
 * Hamama Design System — DelightMoment
 * Source: ux-design-specification.md UX-DR12
 *
 * Lottie confetti animation shown exactly ONCE per user lifetime on first successful delivery.
 * Personalized message: "مبروك يا [name]!"
 *
 * Peer dependency: lottie-react-native ^7.0.0
 * Asset: packages/ui/assets/animations/delight_moment.json (≤150KB)
 */

import React, { useRef, useEffect } from 'react'
import { View, Text, StyleSheet, ViewStyle } from 'react-native'
import LottieView from 'lottie-react-native'
import type { AnimationObject } from 'lottie-react-native'
import { AppTheme } from '../theme'
import { useAccessibilityPreferences } from '../context/AccessibilityContext'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const delightAnimation = require('../../assets/animations/delight_moment.json') as AnimationObject

interface DelightMomentProps {
  /** Customer's first name — shown in personalized message */
  name: string
  /** Callback fired when animation completes */
  onAnimationFinish?: () => void
  /** Optional container style override */
  style?: ViewStyle
}

/**
 * First-order delight animation component.
 * Plays warm confetti (Terracotta Gold + Deep Olive) once.
 * Shows personalized Arabic congratulation message.
 *
 * Fire exactly once per user account lifetime (caller is responsible for persistence).
 */
export function DelightMoment({ name, onAnimationFinish, style }: DelightMomentProps) {
  const lottieRef = useRef<LottieView>(null)
  const { preferences } = useAccessibilityPreferences()

  useEffect(() => {
    // Skip animation playback when reduce-motion is enabled (AC4 Story 10.1)
    if (preferences.reduceMotion) {
      onAnimationFinish?.()
      return
    }
    // Start playback immediately on mount
    lottieRef.current?.play()
  }, [preferences.reduceMotion, onAnimationFinish])

  // AC4 Story 10.1 — static fallback when reduce-motion is enabled
  if (preferences.reduceMotion) {
    return (
      <View style={[styles.container, style]}>
        <Text style={styles.staticIcon} accessibilityRole="image" accessibilityLabel="مبروك">
          🎉
        </Text>
        <Text style={styles.message} accessibilityRole="text">
          {`مبروك يا ${name}!`}
        </Text>
      </View>
    )
  }

  return (
    <View style={[styles.container, style]}>
      <LottieView
        ref={lottieRef}
        source={delightAnimation}
        loop={false}
        autoPlay={false}
        onAnimationFinish={onAnimationFinish}
        style={styles.animation}
        resizeMode="contain"
      />
      <Text style={styles.message} accessibilityRole="text">
        {`مبروك يا ${name}!`}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: AppTheme.spacing.xl,
  },
  animation: {
    width: 280,
    height: 280,
  },
  message: {
    ...AppTheme.typography.heading1,
    color: AppTheme.colors.primary,
    textAlign: 'center',
    marginTop: AppTheme.spacing.lg,
    writingDirection: 'rtl',
  },
  staticIcon: {
    fontSize: 80,
    textAlign: 'center',
    marginBottom: AppTheme.spacing.md,
  },
})
