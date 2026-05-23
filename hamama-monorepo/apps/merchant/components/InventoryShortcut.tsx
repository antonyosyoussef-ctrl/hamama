import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing } from '@hamama/ui'

export function InventoryShortcut() {
  const router = useRouter()

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.button}
        onPress={() => router.push('/(home)/inventory' as never)}
        accessibilityRole="button"
        accessibilityLabel="إدارة المنتجات"
      >
        <Text style={styles.buttonText}>إدارة المنتجات</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.sm,
  },
  button: {
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  buttonText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: colors.primary,
    textAlign: 'center',
  },
})