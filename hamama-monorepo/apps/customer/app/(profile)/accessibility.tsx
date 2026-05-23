/**
 * Customer — Accessibility Settings Screen
 * Story 10.1 AC1, AC6
 *
 * Route: /(profile)/accessibility
 * Entry point: (home)/profile.tsx → "إعدادات سهولة الاستخدام"
 */
import React from 'react'
import { useRouter } from 'expo-router'
import { AccessibilitySettingsScreen } from '@hamama/ui'

export default function CustomerAccessibilityScreen() {
  const router = useRouter()
  return <AccessibilitySettingsScreen onBack={() => router.back()} />
}
