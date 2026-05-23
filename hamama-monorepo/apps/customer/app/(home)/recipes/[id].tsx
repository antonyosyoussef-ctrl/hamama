/**
 * Recipe Review Screen — Story 12.2: Recipe-to-Cart Bundles
 *
 * AC2: Shows ingredient rows with mapped product, price, accept/remove/swap controls.
 * AC3: Shows capLimited section with Arabic message.
 * On confirm, pushes only accepted matched items into the Zustand cart store.
 *
 * NFR-05.3: Tap targets ≥ 48dp
 * NFR-05.4: RTL preserved
 */
import React from 'react'
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ToastAndroid,
  Alert,
  AccessibilityInfo,
} from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { lightColors as colors, spacing, SkeletonPlaceholder } from '@hamama/ui'
import { CartBadge } from '../../../components/CartBadge'
import { useRecipeMapping } from '../../../hooks/useRecipeMapping'
import { useCartStore } from '../../../stores/cart.store'
import { useLocationStore } from '../../../stores/location.store'
import type { RecipeIngredientMatch, RecipeIngredientAlternative } from '@hamama/shared-types'

// ─── Local state types ────────────────────────────────────────────────────────

interface ReviewRow {
  match: RecipeIngredientMatch
  /** 'accepted' | 'removed' | id of swap product */
  state: 'accepted' | 'removed'
  /** Currently selected product (after swap) */
  activeProductId: string
  activeProductName: string
  activeMerchantId: string
  activeMerchantName: string
  activeUnitPrice: number
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function RecipeReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()

  const { mapRecipeAsync, isPending, isError } = useRecipeMapping()
  const addItem = useCartStore((s) => s.addItem)
  const neighborhoodId = useLocationStore((s) => s.neighborhoodId)

  const [mapping, setMapping] = React.useState<{
    rows: ReviewRow[]
    unmapped: Array<{ ingredientId: string; nameAr: string; reason: string }>
    capLimited: Array<{ ingredientId: string; nameAr: string }>
  } | null>(null)

  // Load mapping on mount
  React.useEffect(() => {
    if (!id || !neighborhoodId) return
    mapRecipeAsync({ recipeId: id })
      .then((result) => {
        setMapping({
          rows: result.matched.map((match) => ({
            match,
            state: 'accepted',
            activeProductId: match.productId,
            activeProductName: match.productName,
            activeMerchantId: match.merchantId,
            activeMerchantName: match.merchantName,
            activeUnitPrice: match.dealPrice ?? match.unitPrice,
          })),
          unmapped: result.unmapped,
          capLimited: result.capLimited,
        })
      })
      .catch(() => {/* isError handled below */})
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, neighborhoodId])

  function handleRemove(ingredientId: string) {
    setMapping((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        rows: prev.rows.map((row) =>
          row.match.ingredientId === ingredientId ? { ...row, state: 'removed' } : row,
        ),
      }
    })
  }

  function handleAccept(ingredientId: string) {
    setMapping((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        rows: prev.rows.map((row) =>
          row.match.ingredientId === ingredientId ? { ...row, state: 'accepted' } : row,
        ),
      }
    })
  }

  function handleSwap(ingredientId: string, alt: RecipeIngredientAlternative) {
    setMapping((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        rows: prev.rows.map((row) => {
          if (row.match.ingredientId !== ingredientId) return row
          return {
            ...row,
            state: 'accepted',
            activeProductId: alt.productId,
            activeProductName: alt.productName,
            activeMerchantId: alt.merchantId,
            activeMerchantName: alt.merchantName,
            activeUnitPrice: alt.unitPrice,
          }
        }),
      }
    })
  }

  function handleConfirm() {
    if (!mapping) return

    const accepted = mapping.rows.filter((r) => r.state === 'accepted')
    let addedCount = 0
    let merchantCapCount = 0

    for (const row of accepted) {
      const success = addItem({
        id: `recipe-${row.activeProductId}-${Date.now()}`,
        productId: row.activeProductId,
        merchantId: row.activeMerchantId,
        quantity: 1,
        unitPrice: row.activeUnitPrice,
        productName: row.activeProductName,
        merchantName: row.activeMerchantName,
      })
      if (success) {
        addedCount++
      } else {
        merchantCapCount++
      }
    }

    const showToast = (msg: string) => {
      if (Platform.OS === 'android') {
        ToastAndroid.show(msg, ToastAndroid.SHORT)
      } else {
        Alert.alert('', msg)
      }
      AccessibilityInfo.announceForAccessibility(msg)
    }

    if (merchantCapCount > 0) {
      showToast(`${merchantCapCount} منتج مش اتضافش — السلة ممكن تشيل من ٣ محلات بس`)
    }
    if (addedCount > 0) {
      showToast(`تم إضافة ${addedCount} مكون للسلة`)
      router.push('/(home)/cart' as never)
    }
  }

  // ─── Render states ────────────────────────────────────────────────────────

  if (isPending || (!mapping && !isError)) {
    return (
      <View style={styles.container}>
        <Text style={styles.headerTitle}>راجع المكونات قبل ما تضيفها</Text>
        {Array.from({ length: 4 }).map((_, i) => (
          <View key={`sk-${i}`} style={styles.ingredientRow}>
            <SkeletonPlaceholder width="60%" height={16} style={{ marginBottom: spacing.xs }} />
            <SkeletonPlaceholder width="40%" height={14} />
          </View>
        ))}
      </View>
    )
  }

  if (isError || !mapping) {
    return (
      <View style={styles.container}>
        <Text style={styles.headerTitle}>راجع المكونات قبل ما تضيفها</Text>
        <Text style={styles.errorText}>مش قادر يجيب المكونات دلوقتي — جرّب تاني</Text>
      </View>
    )
  }

  const acceptedCount = mapping.rows.filter((r) => r.state === 'accepted').length

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.headerTitle}>راجع المكونات قبل ما تضيفها</Text>

        {/* ── Matched ingredients ── */}
        {mapping.rows.map((row) => (
          <View key={row.match.ingredientId} style={[styles.ingredientRow, row.state === 'removed' && styles.removedRow]}>
            <View style={styles.ingredientInfo}>
              <Text style={styles.ingredientName}>
                {row.match.ingredientNameAr} — {row.match.quantityLabelAr}
              </Text>
              <Text style={styles.productName} numberOfLines={1}>
                {row.activeProductName}
              </Text>
              <Text style={styles.merchantName} numberOfLines={1}>
                {row.activeMerchantName}
              </Text>
              <Text style={styles.price}>{row.activeUnitPrice.toFixed(2)} ج.م</Text>
            </View>

            <View style={styles.actionButtons}>
              {row.state === 'removed' ? (
                <TouchableOpacity
                  style={styles.acceptBtn}
                  onPress={() => handleAccept(row.match.ingredientId)}
                  accessibilityRole="button"
                  accessibilityLabel={`أضف ${row.match.ingredientNameAr}`}
                >
                  <Text style={styles.acceptBtnText}>أضف</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.removeBtn}
                  onPress={() => handleRemove(row.match.ingredientId)}
                  accessibilityRole="button"
                  accessibilityLabel={`احذف ${row.match.ingredientNameAr}`}
                >
                  <Text style={styles.removeBtnText}>احذف</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Swap alternatives */}
            {row.state !== 'removed' && row.match.alternatives.length > 0 && (
              <View style={styles.alternativesRow}>
                <Text style={styles.alternativesLabel}>بدائل:</Text>
                {row.match.alternatives.map((alt) => (
                  <TouchableOpacity
                    key={alt.productId}
                    style={[
                      styles.altChip,
                      row.activeProductId === alt.productId && styles.altChipActive,
                    ]}
                    onPress={() => handleSwap(row.match.ingredientId, alt)}
                    accessibilityRole="button"
                    accessibilityLabel={`استبدل بـ ${alt.productName}`}
                  >
                    <Text
                      style={[
                        styles.altChipText,
                        row.activeProductId === alt.productId && styles.altChipTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {alt.productName}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        ))}

        {/* ── Unmapped ingredients ── */}
        {mapping.unmapped.length > 0 && (
          <View style={styles.unmappedSection}>
            <Text style={styles.unmappedHeader}>مش لاقيين في حيك:</Text>
            {mapping.unmapped.map((u) => (
              <Text key={u.ingredientId} style={styles.unmappedItem}>
                • {u.nameAr}
              </Text>
            ))}
          </View>
        )}

        {/* ── Cap-limited ingredients ── */}
        {mapping.capLimited.length > 0 && (
          <View style={styles.capLimitedSection}>
            <Text style={styles.capLimitedHeader}>
              مش هينفع نضيف الكل في عربية واحدة — اخترنا الأقرب لحيك
            </Text>
            {mapping.capLimited.map((c) => (
              <Text key={c.ingredientId} style={styles.capLimitedItem}>
                • {c.nameAr}
              </Text>
            ))}
          </View>
        )}
      </ScrollView>

      {/* ── Confirm CTA ── */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.confirmBtn, acceptedCount === 0 && styles.confirmBtnDisabled]}
          onPress={handleConfirm}
          disabled={acceptedCount === 0}
          accessibilityRole="button"
          accessibilityLabel={`ضيف ${acceptedCount} مكون للسلة`}
        >
          <Text style={styles.confirmBtnText}>
            {acceptedCount > 0 ? `ضيف ${acceptedCount} مكون للسلة` : 'اختار على الأقل مكون واحد'}
          </Text>
        </TouchableOpacity>
      </View>

      <CartBadge />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: spacing.xxl * 3,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    textAlign: 'right',
  },
  errorText: {
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: colors.error ?? '#D00',
    textAlign: 'right',
    paddingHorizontal: spacing.lg,
  },
  ingredientRow: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  removedRow: {
    opacity: 0.45,
  },
  ingredientInfo: {
    alignItems: 'flex-end',
    marginBottom: spacing.xs,
  },
  ingredientName: {
    fontSize: 15,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: 2,
  },
  productName: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.text,
    textAlign: 'right',
  },
  merchantName: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
  },
  price: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.primary,
    textAlign: 'right',
    marginTop: 2,
  },
  actionButtons: {
    flexDirection: 'row-reverse',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  removeBtn: {
    backgroundColor: colors.error ?? '#D00',
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeBtnText: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  acceptBtn: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  acceptBtnText: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  alternativesRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: spacing.xs,
    gap: spacing.xs,
  },
  alternativesLabel: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
  },
  altChip: {
    backgroundColor: colors.background,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border ?? colors.textSecondary,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    maxWidth: 120,
  },
  altChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  altChipText: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: colors.text,
  },
  altChipTextActive: {
    color: '#fff',
  },
  unmappedSection: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  unmappedHeader: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.xs,
  },
  unmappedItem: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: 2,
  },
  capLimitedSection: {
    backgroundColor: '#FFF3CD',
    borderRadius: 10,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  capLimitedHeader: {
    fontSize: 13,
    fontFamily: 'Tajawal_700Bold',
    color: '#856404',
    textAlign: 'right',
    marginBottom: spacing.xs,
  },
  capLimitedItem: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: '#856404',
    textAlign: 'right',
    marginBottom: 2,
  },
  footer: {
    position: 'absolute',
    bottom: 80, // above CartBadge FAB
    left: spacing.lg,
    right: spacing.lg,
  },
  confirmBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    minHeight: 52,
    justifyContent: 'center',
  },
  confirmBtnDisabled: {
    opacity: 0.5,
  },
  confirmBtnText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
})
