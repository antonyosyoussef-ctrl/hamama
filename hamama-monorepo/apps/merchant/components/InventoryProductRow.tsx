import React, { useEffect, useState } from 'react'
import {
  AccessibilityInfo,
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { lightColors as colors, spacing, inventoryToggleHint } from '@hamama/ui'
import type { MerchantInventoryProduct } from '@hamama/shared-types'

export const INVENTORY_TOGGLE_ERROR = 'مش قادر نحدّث حالة المنتج — جرّب تاني'

interface InventoryProductRowProps {
  product: MerchantInventoryProduct
  onToggle: (productId: string, isAvailable: boolean) => Promise<void>
  onFlashDeal?: (product: MerchantInventoryProduct) => void
}

export function InventoryProductRow({ product, onToggle, onFlashDeal }: InventoryProductRowProps) {
  const [isAvailable, setIsAvailable] = useState(product.isAvailable)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setIsAvailable(product.isAvailable)
  }, [product.isAvailable])

  const handleToggle = async () => {
    if (pending) return

    const previousAvailability = isAvailable
    const nextAvailability = !previousAvailability

    setIsAvailable(nextAvailability)
    setError(null)
    setPending(true)

    try {
      await onToggle(product.id, nextAvailability)
    } catch {
      setIsAvailable(previousAvailability)
      setError(INVENTORY_TOGGLE_ERROR)
      AccessibilityInfo.announceForAccessibility(INVENTORY_TOGGLE_ERROR)
    } finally {
      setPending(false)
    }
  }

  const priceLabel = `LE ${product.price.toFixed(2)}`
  const statusLabel = isAvailable ? 'ظاهر للزبائن' : 'مخفي عن الزبائن'
  const toggleLabel = pending ? 'جار التحديث' : isAvailable ? 'متاح' : 'مخفي'
  const initial = product.name.trim().charAt(0) || 'ح'

  return (
    <View style={styles.row} testID={`inventory-row-${product.id}`}>
      <View style={styles.productInfo}>
        {product.photoUrl ? (
          <Image source={{ uri: product.photoUrl }} style={styles.photo} />
        ) : (
          <View style={styles.photoPlaceholder}>
            <Text style={styles.photoPlaceholderText}>{initial}</Text>
          </View>
        )}

        <View style={styles.textBlock}>
          <Text style={styles.name} numberOfLines={2}>{product.name}</Text>
          <Text style={styles.price}>{priceLabel}</Text>
          <Text style={[styles.status, isAvailable ? styles.statusAvailable : styles.statusHidden]}>
            {statusLabel}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={[
          styles.toggle,
          isAvailable ? styles.toggleAvailable : styles.toggleHidden,
          pending && styles.togglePending,
        ]}
        onPress={handleToggle}
        disabled={pending}
        accessibilityRole="switch"
        accessibilityState={{ checked: isAvailable, busy: pending, disabled: pending }}
        accessibilityLabel={`${product.name} - ${statusLabel}`}
        accessibilityHint={inventoryToggleHint(isAvailable)}
        testID={`availability-toggle-${product.id}`}
      >
        {pending ? (
          <ActivityIndicator color={isAvailable ? colors.onPrimary : colors.primary} size="small" />
        ) : (
          <Text style={[styles.toggleText, isAvailable ? styles.toggleTextAvailable : styles.toggleTextHidden]}>
            {toggleLabel}
          </Text>
        )}
      </TouchableOpacity>

      {error && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}

      {onFlashDeal && product.isAvailable && (
        <TouchableOpacity
          style={styles.flashBtn}
          onPress={() => onFlashDeal(product)}
          accessibilityRole="button"
          accessibilityLabel={`عرض فلاش على ${product.name}`}
          testID={`flash-deal-btn-${product.id}`}
        >
          <Text style={styles.flashBtnText}>عرض فلاش 🔥</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.surface,
    borderRadius: 8,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  productInfo: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  photo: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: colors.disabled,
  },
  photoPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4E3C7',
  },
  photoPlaceholderText: {
    fontSize: 22,
    fontFamily: 'Tajawal_700Bold',
    color: colors.secondary,
  },
  textBlock: {
    flex: 1,
  },
  name: {
    fontSize: 17,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: 2,
  },
  price: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: 2,
  },
  status: {
    fontSize: 13,
    fontFamily: 'Tajawal_500Medium',
    textAlign: 'right',
  },
  statusAvailable: {
    color: colors.success,
  },
  statusHidden: {
    color: colors.error,
  },
  toggle: {
    minHeight: 56,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  toggleAvailable: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  toggleHidden: {
    backgroundColor: '#FFFFFF',
    borderColor: colors.primary,
  },
  togglePending: {
    opacity: 0.72,
  },
  toggleText: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    textAlign: 'center',
  },
  toggleTextAvailable: {
    color: colors.onPrimary,
  },
  toggleTextHidden: {
    color: colors.primary,
  },
  error: {
    marginTop: spacing.sm,
    color: colors.error,
    fontSize: 13,
    fontFamily: 'Tajawal_500Medium',
    textAlign: 'right',
  },
  flashBtn: {
    marginTop: spacing.sm,
    backgroundColor: '#FFF3E0',
    borderRadius: 8,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignSelf: 'flex-end',
    borderWidth: 1,
    borderColor: '#FF9800',
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flashBtnText: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: '#E65100',
  },
})