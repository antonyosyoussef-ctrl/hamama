/**
 * Merchant Orders Tab Layout — Story 5.2: Two-Button Merchant Interface
 *
 * Two-tab bottom navigator:
 *  Tab 1 — "أوردرات جديدة" (new / pending orders)
 *  Tab 2 — "أوردرات جاهزة" (ready / accepted orders)
 *
 * AC1: Each tab labelled in Arabic with icon + text label.
 * AC1: Badge count shows pending items per tab.
 */
import React from 'react'
import { Tabs } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { lightColors as colors } from '@hamama/ui'
import { useNewOrders } from '../../../lib/use-orders'
import { useReadyOrders } from '../../../lib/use-orders'

export default function OrdersTabLayout() {
  const { count: newCount } = useNewOrders()
  const { count: readyCount } = useReadyOrders()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: {
          fontFamily: 'Tajawal_500Medium',
          fontSize: 13,
        },
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
      }}
    >
      <Tabs.Screen
        name="new-orders"
        options={{
          title: 'أوردرات جديدة',
          tabBarBadge: newCount > 0 ? newCount : undefined,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="receipt-outline" size={size} color={color} />
          ),
          tabBarAccessibilityLabel: 'أوردرات جديدة',
        }}
      />
      <Tabs.Screen
        name="ready-orders"
        options={{
          title: 'أوردرات جاهزة',
          tabBarBadge: readyCount > 0 ? readyCount : undefined,
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="checkmark-circle-outline" size={size} color={color} />
          ),
          tabBarAccessibilityLabel: 'أوردرات جاهزة',
        }}
      />
    </Tabs>
  )
}
