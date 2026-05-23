/**
 * Manage Addresses Screen — Story 3.2 AC1/AC2/AC3
 *
 * Displays the full list of saved addresses with:
 *   - Default address badge
 *   - Swipe-to-delete
 *   - FAB to add new address
 *
 * Route: /(profile)/addresses
 */
import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'
import { AddressList } from '../../components/AddressList'

export default function AddressesScreen() {
  const router = useRouter()

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="رجوع"
        >
          <Text style={styles.backText}>→</Text>
        </TouchableOpacity>
        <Text style={styles.title}>عناوين التوصيل</Text>
      </View>

      {/* Address list with swipe-to-delete */}
      <AddressList />

      {/* FAB: Add new address */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/(profile)/add-address')}
        accessibilityRole="button"
        accessibilityLabel="إضافة عنوان جديد"
      >
        <Text style={styles.fabText}>+ إضافة عنوان جديد</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  backBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: {
    fontSize: 24,
    color: colors.text,
  },
  title: {
    flex: 1,
    fontFamily: 'Tajawal_700Bold',
    fontSize: 20,
    color: colors.text,
    textAlign: 'right',
  },
  fab: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    height: 52,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabText: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 16,
    color: '#fff',
  },
})
