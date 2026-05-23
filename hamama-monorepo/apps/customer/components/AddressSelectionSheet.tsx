/**
 * AddressSelectionSheet — Story 4.1 AC7
 *
 * Bottom sheet modal for selecting a saved delivery address.
 * Displays all saved addresses for one-tap selection.
 * RTL layout with Tajawal font throughout.
 */
import React from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Pressable,
} from 'react-native'
import { lightColors as colors, spacing, TabletDialog } from '@hamama/ui'
import type { CustomerAddress } from '@hamama/shared-types'

interface AddressSelectionSheetProps {
  visible: boolean
  addresses: CustomerAddress[]
  selectedAddressId: string
  onSelect: (address: CustomerAddress) => void
  onClose: () => void
  onAddNew: () => void
}

export function AddressSelectionSheet({
  visible,
  addresses,
  selectedAddressId,
  onSelect,
  onClose,
  onAddNew,
}: AddressSelectionSheetProps) {
  function renderAddress({ item }: { item: CustomerAddress }) {
    const isSelected = item.id === selectedAddressId
    return (
      <TouchableOpacity
        style={[styles.addressItem, isSelected && styles.addressItemSelected]}
        onPress={() => onSelect(item)}
        accessibilityRole="radio"
        accessibilityState={{ selected: isSelected }}
        accessibilityLabel={item.label ?? 'عنوان توصيل'}
      >
        <View style={styles.addressInfo}>
          <Text style={styles.addressLabel}>
            {item.label ?? 'عنوان التوصيل'}
          </Text>
          <Text style={styles.addressCoords}>
            {Number(item.lat).toFixed(4)}, {Number(item.lng).toFixed(4)}
          </Text>
          {item.isDefault && (
            <Text style={styles.defaultBadge}>الافتراضي</Text>
          )}
        </View>
        <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>
          {isSelected && <View style={styles.radioInner} />}
        </View>
      </TouchableOpacity>
    )
  }

  return (
    <TabletDialog visible={visible} onDismiss={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          {/* Handle bar */}
          <View style={styles.handleBar} />

          <Text style={styles.title}>اختار عنوان التوصيل</Text>

          <FlatList
            data={addresses}
            keyExtractor={(item) => item.id}
            renderItem={renderAddress}
            ListEmptyComponent={
              <Text style={styles.emptyText}>مفيش عناوين محفوظة</Text>
            }
          />

          <TouchableOpacity
            style={styles.addNewButton}
            onPress={onAddNew}
            accessibilityRole="button"
            accessibilityLabel="إضافة عنوان جديد"
          >
            <Text style={styles.addNewText}>+ إضافة عنوان جديد</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </TabletDialog>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: spacing.md,
    maxHeight: '70%',
  },
  handleBar: {
    width: 40,
    height: 4,
    backgroundColor: colors.outline,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 18,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  addressItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 2,
    borderColor: colors.outline,
    minHeight: 64,
  },
  addressItemSelected: {
    borderColor: colors.terracottaGold,
    backgroundColor: colors.terracottaGold + '10',
  },
  addressInfo: {
    flex: 1,
  },
  addressLabel: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: colors.text,
    textAlign: 'right',
  },
  addressCoords: {
    fontSize: 12,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    marginTop: 2,
  },
  defaultBadge: {
    fontSize: 11,
    fontFamily: 'Tajawal-Medium',
    color: colors.terracottaGold,
    marginTop: 2,
    textAlign: 'right',
  },
  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.outline,
    justifyContent: 'center',
    alignItems: 'center',
    marginStart: spacing.sm,
  },
  radioOuterSelected: {
    borderColor: colors.terracottaGold,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.terracottaGold,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: 'Tajawal-Regular',
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  addNewButton: {
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.outline,
    marginTop: spacing.sm,
  },
  addNewText: {
    fontSize: 16,
    fontFamily: 'Tajawal-Bold',
    color: colors.terracottaGold,
  },
})
