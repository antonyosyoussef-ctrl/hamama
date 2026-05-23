/**
 * AddressList — Story 3.2 AC2 + AC3
 *
 * Reusable component that fetches and displays the customer's saved addresses.
 * Supports:
 *   - Default address badge
 *   - Swipe-to-delete (react-native-gesture-handler Swipeable)
 *   - Optional onSelect prop for checkout integration (Story 4.1)
 *
 * NFR-05.1: Arabic UI, RTL layout.
 * NFR-05.3: Minimum touch target 48dp.
 */
import React, { useRef } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native'
import { Swipeable } from 'react-native-gesture-handler'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { getCustomerAddresses, deleteCustomerAddress } from '@hamama/api-client'
import type { CustomerAddress } from '@hamama/shared-types'
import { ADDRESS_KEYS } from '../constants/query-keys'

interface AddressListProps {
  /** Called when user taps an address row — used by checkout (Story 4.1). */
  onSelect?: (address: CustomerAddress) => void
}

async function fetchAddresses(): Promise<CustomerAddress[]> {
  const auth = getAuth()
  const idToken = await auth.currentUser!.getIdToken()
  return getCustomerAddresses(idToken)
}

async function removeAddress(addressId: string): Promise<void> {
  const auth = getAuth()
  const idToken = await auth.currentUser!.getIdToken()
  await deleteCustomerAddress(idToken, addressId)
}

export function AddressList({ onSelect }: AddressListProps) {
  const queryClient = useQueryClient()
  const swipeableRefs = useRef<Map<string, Swipeable | null>>(new Map())

  const { data: addresses, isLoading, isError } = useQuery<CustomerAddress[]>({
    queryKey: ADDRESS_KEYS.list,
    queryFn: fetchAddresses,
  })

  const { mutate: doDelete, isPending: isDeleting } = useMutation({
    mutationFn: removeAddress,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADDRESS_KEYS.list })
    },
    onError: () => {
      Alert.alert('خطأ', 'مش قادر نحذف العنوان دلوقتي، حاول تاني')
    },
  })

  function confirmDelete(addressId: string) {
    // Close swipeable first
    swipeableRefs.current.get(addressId)?.close()

    Alert.alert(
      'حذف العنوان',
      'هل أنت متأكد إنك عايز تحذف العنوان ده؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: () => doDelete(addressId),
        },
      ],
      { cancelable: true },
    )
  }

  function renderDeleteAction(addressId: string) {
    return (
      <TouchableOpacity
        style={styles.deleteAction}
        onPress={() => confirmDelete(addressId)}
        accessibilityRole="button"
        accessibilityLabel="حذف العنوان"
      >
        <Text style={styles.deleteActionText}>حذف</Text>
      </TouchableOpacity>
    )
  }

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    )
  }

  if (isError) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>حدث خطأ أثناء تحميل العناوين</Text>
      </View>
    )
  }

  if (!addresses || addresses.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>مفيش عناوين محفوظة لحد دلوقتي</Text>
      </View>
    )
  }

  return (
    <FlatList
      data={addresses}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => (
        <Swipeable
          ref={(ref) => {
            swipeableRefs.current.set(item.id, ref)
          }}
          renderRightActions={() => renderDeleteAction(item.id)}
          overshootRight={false}
        >
          <TouchableOpacity
            style={styles.row}
            onPress={() => onSelect?.(item)}
            activeOpacity={onSelect ? 0.7 : 1}
            accessibilityRole={onSelect ? 'button' : 'none'}
            accessibilityLabel={item.label ?? 'عنوان محفوظ'}
          >
            {/* Icon */}
            <View style={styles.iconWrapper}>
              <Text style={styles.icon}>📍</Text>
            </View>

            {/* Text content — RTL: label right, neighbourhood left */}
            <View style={styles.textWrapper}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>{item.label ?? 'عنوان'}</Text>
                {item.isDefault && (
                  <View style={styles.defaultBadge}>
                    <Text style={styles.defaultBadgeText}>الافتراضي</Text>
                  </View>
                )}
              </View>
              <Text style={styles.subLabel} numberOfLines={1}>
                {`${item.lat.toFixed(4)}°، ${item.lng.toFixed(4)}°`}
              </Text>
            </View>
          </TouchableOpacity>
        </Swipeable>
      )}
    />
  )
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  row: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    minHeight: 64,
  },
  iconWrapper: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 20,
  },
  textWrapper: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingRight: spacing.sm,
  },
  labelRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.xs,
  },
  label: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 15,
    color: colors.text,
  },
  subLabel: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    textAlign: 'right',
  },
  defaultBadge: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  defaultBadgeText: {
    fontFamily: 'Tajawal_500Medium',
    fontSize: 11,
    color: '#fff',
  },
  deleteAction: {
    backgroundColor: '#E53935',
    justifyContent: 'center',
    alignItems: 'center',
    width: 80,
    borderRadius: 12,
    marginBottom: spacing.sm,
  },
  deleteActionText: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 14,
    color: '#fff',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xl,
  },
  errorText: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 14,
    color: colors.textSecondary,
  },
  emptyText: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 14,
    color: colors.textSecondary,
  },
})
