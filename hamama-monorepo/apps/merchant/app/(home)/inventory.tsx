import React, { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useRouter } from 'expo-router'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { InventoryProductRow } from '../../components/InventoryProductRow'
import { FlashDealFormModal } from '../../components/FlashDealFormModal'
import {
  fetchMerchantInventory,
  updateProductAvailability,
  createProduct,
  updateProduct,
  deleteProduct,
  type MerchantInventoryProduct,
} from '../../lib/inventory-api'
import {
  createFlashDeal,
  getMerchantFlashDeals,
  cancelFlashDeal,
} from '@hamama/api-client'
import type { FlashDealApiItem } from '@hamama/api-client'

const CATEGORIES = [
  { label: 'بقالة', value: 'groceries' },
  { label: 'مخبوزات', value: 'bakery' },
  { label: 'ألبان', value: 'dairy' },
  { label: 'خضروات', value: 'vegetables' },
  { label: 'صيدلية', value: 'pharmacy' },
  { label: 'أخرى', value: 'other' },
]

interface ProductFormState {
  name: string
  price: string
  category: string
  photoUrl: string
}

const EMPTY_FORM: ProductFormState = { name: '', price: '', category: 'groceries', photoUrl: '' }

export default function MerchantInventoryScreen() {
  const router = useRouter()
  const auth = getAuth()
  const [products, setProducts] = useState<MerchantInventoryProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Flash deal state
  const [activeDeals, setActiveDeals] = useState<FlashDealApiItem[]>([])
  const [flashModalProduct, setFlashModalProduct] = useState<MerchantInventoryProduct | null>(null)
  const [flashDealError, setFlashDealError] = useState<string | null>(null)

  // Product form modal state
  const [formVisible, setFormVisible] = useState(false)
  const [editingProduct, setEditingProduct] = useState<MerchantInventoryProduct | null>(null)
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM)
  const [formLoading, setFormLoading] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const loadInventory = useCallback(async () => {
    try {
      setError(null)
      const result = await fetchMerchantInventory()
      setProducts(result.products)
      // Load active flash deals alongside inventory
      const idToken = await auth.currentUser?.getIdToken()
      if (idToken) {
        const dealsResult = await getMerchantFlashDeals(idToken)
        setActiveDeals(dealsResult.deals.filter((d) => d.status === 'active'))
      }
    } catch {
      setError('مش قادرين نجيب المنتجات دلوقتي')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [auth])

  useEffect(() => {
    void loadInventory()
  }, [loadInventory])

  const handleRefresh = () => {
    setRefreshing(true)
    void loadInventory()
  }

  const handleToggle = async (productId: string, isAvailable: boolean) => {
    await updateProductAvailability(productId, isAvailable)
    setProducts((currentProducts) =>
      currentProducts.map((product) =>
        product.id === productId ? { ...product, isAvailable } : product,
      ),
    )
  }

  const handleFlashDealOpen = (product: MerchantInventoryProduct) => {
    setFlashDealError(null)
    setFlashModalProduct(product)
  }

  const handleFlashDealSubmit = async (dto: {
    productId: string
    discountPercent: number
    durationHours: 1 | 2 | 4 | 8
    note?: string
  }) => {
    const idToken = await auth.currentUser?.getIdToken()
    if (!idToken) throw new Error('يرجى تسجيل الدخول مرة أخرى')
    const newDeal = await createFlashDeal(idToken, dto)
    setActiveDeals((prev) => [newDeal, ...prev])
  }

  const handleCancelDeal = async (dealId: string) => {
    Alert.alert('إنهاء العرض', 'هتوقف العرض الحالي — هل أنت متأكد؟', [
      { text: 'مش دلوقتي', style: 'cancel' },
      {
        text: 'إنهاء العرض',
        style: 'destructive',
        onPress: async () => {
          try {
            const idToken = await auth.currentUser?.getIdToken()
            if (!idToken) return
            await cancelFlashDeal(idToken, dealId)
            setActiveDeals((prev) => prev.filter((d) => d.id !== dealId))
          } catch {
            setFlashDealError('مش قادرين نوقف العرض دلوقتي — جرب تاني')
          }
        },
      },
    ])
  }

  // ── Product CRUD handlers ──────────────────────────────────────────────────

  const openAddForm = () => {
    setEditingProduct(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setFormVisible(true)
  }

  const openEditForm = (product: MerchantInventoryProduct) => {
    setEditingProduct(product)
    setForm({
      name: product.name,
      price: String(product.price),
      category: product.category,
      photoUrl: product.photoUrl ?? '',
    })
    setFormError(null)
    setFormVisible(true)
  }

  const handleFormSave = async () => {
    const trimmedName = form.name.trim()
    const parsedPrice = parseFloat(form.price)
    if (!trimmedName) { setFormError('ادخل اسم المنتج'); return }
    if (isNaN(parsedPrice) || parsedPrice <= 0) { setFormError('ادخل سعر صحيح'); return }
    setFormLoading(true)
    setFormError(null)
    try {
      const photoUrl = form.photoUrl.trim() || null
      if (editingProduct) {
        const updated = await updateProduct(editingProduct.id, {
          name: trimmedName,
          price: parsedPrice,
          category: form.category,
          photoUrl,
        })
        setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      } else {
        const created = await createProduct({
          name: trimmedName,
          price: parsedPrice,
          category: form.category,
          photoUrl,
        })
        setProducts((prev) => [created, ...prev])
      }
      setFormVisible(false)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'حصل خطأ — جرب تاني'
      setFormError(msg)
    } finally {
      setFormLoading(false)
    }
  }

  const handleDeleteProduct = (product: MerchantInventoryProduct) => {
    Alert.alert('حذف المنتج', `هتحذف "${product.name}" — هل أنت متأكد؟`, [
      { text: 'لأ', style: 'cancel' },
      {
        text: 'احذف',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteProduct(product.id)
            setProducts((prev) => prev.filter((p) => p.id !== product.id))
          } catch {
            Alert.alert('خطأ', 'مش قادرين نحذف المنتج دلوقتي')
          }
        },
      },
    ])
  }

  // ──────────────────────────────────────────────────────────────────────────

  const renderEmpty = () => {
    if (loading) return null
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>لسه مفيش منتجات في المحل</Text>
      </View>
    )
  }

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => router.replace('/(home)/orders/new-orders' as never)}
        accessibilityRole="button"
        accessibilityLabel="رجوع للأوردرات"
      >
        <Text style={styles.backButtonText}>رجوع</Text>
      </TouchableOpacity>
      <View style={styles.titleRow}>
        <Text style={styles.title}>المنتجات</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={openAddForm}
          accessibilityRole="button"
          accessibilityLabel="إضافة منتج جديد"
        >
          <Text style={styles.addButtonText}>+ إضافة منتج</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.subtitle}>دوس على الحالة عشان تخفي المنتج أو ترجعه للزبائن</Text>
      {error && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  )

  return (
    <SafeAreaView style={styles.container}>
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <>
          <FlatList
            data={products}
            keyExtractor={(product) => product.id}
            renderItem={({ item }) => (
              <View>
                <InventoryProductRow
                  product={item}
                  onToggle={handleToggle}
                  onFlashDeal={handleFlashDealOpen}
                />
                <View style={styles.productActions}>
                  <TouchableOpacity
                    style={styles.editBtn}
                    onPress={() => openEditForm(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`تعديل ${item.name}`}
                  >
                    <Text style={styles.editBtnText}>تعديل</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDeleteProduct(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`حذف ${item.name}`}
                  >
                    <Text style={styles.deleteBtnText}>حذف</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            ListHeaderComponent={
              <>
                {renderHeader()}
                {activeDeals.length > 0 && (
                  <View style={styles.activeDealsSection}>
                    <Text style={styles.activeDealsTitle}>عروضي النشطة 🔥</Text>
                    {flashDealError && (
                      <Text style={styles.activeDealsError}>{flashDealError}</Text>
                    )}
                    {activeDeals.map((deal) => (
                      <View key={deal.id} style={styles.activeDealCard}>
                        <View style={styles.activeDealInfo}>
                          <Text style={styles.activeDealProduct}>{deal.productName}</Text>
                          <Text style={styles.activeDealPrice}>
                            {deal.dealPrice.toFixed(2)} ج.م ({deal.discountPercent}% خصم)
                          </Text>
                          <Text style={styles.activeDealExpiry}>
                            ينتهي: {new Date(deal.expiresAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={styles.cancelDealBtn}
                          onPress={() => void handleCancelDeal(deal.id)}
                          accessibilityRole="button"
                          accessibilityLabel={`إنهاء عرض ${deal.productName}`}
                        >
                          <Text style={styles.cancelDealBtnText}>إنهاء العرض</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
              </>
            }
            ListEmptyComponent={renderEmpty}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={colors.primary}
              />
            }
          />

          <FlashDealFormModal
            visible={flashModalProduct !== null}
            product={flashModalProduct}
            onClose={() => setFlashModalProduct(null)}
            onSubmit={handleFlashDealSubmit}
          />

          {/* ── Product add/edit modal ── */}
          <Modal
            visible={formVisible}
            animationType="slide"
            transparent
            onRequestClose={() => setFormVisible(false)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>
                  {editingProduct ? 'تعديل المنتج' : 'إضافة منتج جديد'}
                </Text>

                <Text style={styles.fieldLabel}>اسم المنتج</Text>
                <TextInput
                  style={styles.input}
                  value={form.name}
                  onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
                  placeholder="مثال: لبن كامل الدسم"
                  textAlign="right"
                  editable={!formLoading}
                />

                <Text style={styles.fieldLabel}>السعر (ج.م)</Text>
                <TextInput
                  style={styles.input}
                  value={form.price}
                  onChangeText={(v) => setForm((f) => ({ ...f, price: v }))}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  textAlign="right"
                  editable={!formLoading}
                />

                <Text style={styles.fieldLabel}>الفئة</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
                  {CATEGORIES.map((cat) => (
                    <TouchableOpacity
                      key={cat.value}
                      style={[styles.categoryChip, form.category === cat.value && styles.categoryChipActive]}
                      onPress={() => setForm((f) => ({ ...f, category: cat.value }))}
                    >
                      <Text style={[styles.categoryChipText, form.category === cat.value && styles.categoryChipTextActive]}>
                        {cat.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <Text style={styles.fieldLabel}>رابط صورة المنتج (اختياري)</Text>
                <TextInput
                  style={styles.input}
                  value={form.photoUrl}
                  onChangeText={(v) => setForm((f) => ({ ...f, photoUrl: v }))}
                  placeholder="https://example.com/image.jpg"
                  textAlign="left"
                  autoCapitalize="none"
                  keyboardType="url"
                  editable={!formLoading}
                />

                {formError && <Text style={styles.formError}>{formError}</Text>}

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => setFormVisible(false)}
                    disabled={formLoading}
                  >
                    <Text style={styles.cancelBtnText}>إلغاء</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.saveBtn, formLoading && styles.saveBtnDisabled]}
                    onPress={() => void handleFormSave()}
                    disabled={formLoading}
                  >
                    {formLoading ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text style={styles.saveBtnText}>حفظ</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        </>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: spacing.md,
    flexGrow: 1,
  },
  header: {
    marginBottom: spacing.md,
  },
  titleRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  addButton: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonText: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  productActions: {
    flexDirection: 'row-reverse',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.sm,
  },
  editBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.primary,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtnText: {
    fontSize: 13,
    fontFamily: 'Tajawal_700Bold',
    color: colors.primary,
  },
  deleteBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#EF5350',
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {
    fontSize: 13,
    fontFamily: 'Tajawal_700Bold',
    color: '#EF5350',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: spacing.lg,
    paddingBottom: 36,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.md,
  },
  fieldLabel: {
    fontSize: 14,
    fontFamily: 'Tajawal_700Bold',
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: 4,
    marginTop: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.text,
    backgroundColor: colors.surface,
    minHeight: 48,
  },
  categoryScroll: {
    marginVertical: spacing.sm,
  },
  categoryChip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginEnd: spacing.sm,
    backgroundColor: colors.surface,
  },
  categoryChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryChipText: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: colors.text,
  },
  categoryChipTextActive: {
    color: '#fff',
  },
  formError: {
    marginTop: spacing.sm,
    fontSize: 13,
    fontFamily: 'Tajawal_500Medium',
    color: colors.error,
    textAlign: 'right',
  },
  modalActions: {
    flexDirection: 'row-reverse',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 10,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 10,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelBtnText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: colors.textSecondary,
  },
  backButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  backButtonText: {
    fontSize: 15,
    fontFamily: 'Tajawal_700Bold',
    color: colors.primary,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 15,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xl,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  error: {
    marginTop: spacing.sm,
    color: colors.error,
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    textAlign: 'right',
  },
  activeDealsSection: {
    marginBottom: spacing.md,
    backgroundColor: '#FFF8E1',
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#FFD54F',
  },
  activeDealsTitle: {
    fontSize: 17,
    fontFamily: 'Tajawal_700Bold',
    color: '#E65100',
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  activeDealsError: {
    fontSize: 13,
    fontFamily: 'Tajawal_500Medium',
    color: colors.error,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  activeDealCard: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#FFE082',
  },
  activeDealInfo: {
    flex: 1,
  },
  activeDealProduct: {
    fontSize: 15,
    fontFamily: 'Tajawal_700Bold',
    color: '#333',
    textAlign: 'right',
  },
  activeDealPrice: {
    fontSize: 14,
    fontFamily: 'Tajawal_500Medium',
    color: '#FF6D00',
    textAlign: 'right',
  },
  activeDealExpiry: {
    fontSize: 12,
    fontFamily: 'Tajawal_400Regular',
    color: '#888',
    textAlign: 'right',
  },
  cancelDealBtn: {
    marginStart: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: '#FFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#EF5350',
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelDealBtnText: {
    fontSize: 13,
    fontFamily: 'Tajawal_700Bold',
    color: '#EF5350',
  },
})