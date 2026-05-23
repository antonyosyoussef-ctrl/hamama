/**
 * NeighborhoodSelectScreen — Story 3.1 AC3
 *
 * Manual neighborhood picker shown when GPS is denied or when
 * confirm-neighborhood fails to detect a neighborhood.
 *
 * Shows a searchable list of all active neighborhoods.
 * On selection: saves as default address + persists to Zustand → /(home).
 *
 * NFR-05.1: Full Arabic (ar-EG), RTL layout.
 * NFR-05.3: Minimum touch target 48dp.
 */
import React, { useState, useMemo } from 'react'
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useQuery, useMutation } from '@tanstack/react-query'
import { getAuth } from 'firebase/auth'
import { lightColors as colors, spacing } from '@hamama/ui'
import { getAllNeighborhoods, saveCustomerAddress } from '@hamama/api-client'
import { LOCATION_KEYS } from '../../constants/query-keys'
import { useLocationStore } from '../../stores/location.store'

export default function NeighborhoodSelectScreen() {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const setNeighborhood = useLocationStore((s) => s.setNeighborhood)

  const { data: neighborhoods = [], isLoading, isError } = useQuery({
    queryKey: LOCATION_KEYS.all,
    queryFn: async () => {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      return getAllNeighborhoods(idToken)
    },
  })

  const filtered = useMemo(() => {
    if (!search.trim()) return neighborhoods
    return neighborhoods.filter((n) =>
      n.displayNameAr.includes(search.trim()),
    )
  }, [neighborhoods, search])

  const saveMutation = useMutation({
    mutationFn: async (neighborhoodId: string) => {
      const auth = getAuth()
      const idToken = await auth.currentUser!.getIdToken()
      return saveCustomerAddress(idToken, {
        lat: 0,
        lng: 0,
        neighborhoodId,
        isDefault: true,
      })
    },
    onSuccess: (_data, neighborhoodId) => {
      const picked = neighborhoods.find((n) => n.id === neighborhoodId)
      if (picked) {
        setNeighborhood(
          {
            id: picked.id,
            displayNameAr: picked.displayNameAr,
            activeShopCount: picked.activeShopCount,
          },
          0,
          0,
        )
      }
      router.replace('/(home)')
    },
    onError: () => {
      Alert.alert('خطأ', 'مش قادر يحفظ اختيارك — حاول مرة أخرى')
    },
  })

  function handleSelect(neighborhoodId: string) {
    if (saveMutation.isPending) return
    setSelectedId(neighborhoodId)
    saveMutation.mutate(neighborhoodId)
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>اختار حيك</Text>
      <Text style={styles.subtitle}>دور على اسم حيك من القائمة دي</Text>

      <TextInput
        style={styles.searchInput}
        placeholder="ابحث عن حيك..."
        placeholderTextColor={colors.textSecondary}
        value={search}
        onChangeText={setSearch}
        textAlign="right"
        accessibilityLabel="بحث عن حي"
      />

      {isLoading && (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={styles.loader}
        />
      )}

      {isError && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>مش قادر يحمّل الأحياء — تحقق من الإنترنت</Text>
        </View>
      )}

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[
              styles.item,
              selectedId === item.id && saveMutation.isPending && styles.itemSelected,
            ]}
            onPress={() => handleSelect(item.id)}
            disabled={saveMutation.isPending}
            accessibilityRole="button"
            accessibilityLabel={`اختار ${item.displayNameAr}`}
            accessibilityState={{ selected: selectedId === item.id }}
          >
            <Text style={styles.itemName}>{item.displayNameAr}</Text>
            {item.activeShopCount > 0 && (
              <Text style={styles.itemShops}>
                {item.activeShopCount} محل
              </Text>
            )}
            {selectedId === item.id && saveMutation.isPending && (
              <ActivityIndicator size="small" color={colors.primary} />
            )}
          </TouchableOpacity>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    direction: 'rtl',
  },
  title: {
    fontFamily: 'Tajawal_700Bold',
    fontSize: 24,
    color: colors.text,
    textAlign: 'right',
    marginTop: spacing.lg,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'right',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  searchInput: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    height: 48,
    borderRadius: 10,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    fontFamily: 'Tajawal_400Regular',
    fontSize: 15,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  loader: { marginTop: spacing.xl },
  errorBox: {
    marginHorizontal: spacing.lg,
    padding: spacing.md,
    backgroundColor: '#FFF0F0',
    borderRadius: 8,
  },
  errorText: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 14,
    color: colors.error,
    textAlign: 'right',
  },
  listContent: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  item: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    minHeight: 48,
  },
  itemSelected: { opacity: 0.6 },
  itemName: {
    fontFamily: 'Tajawal_500Medium',
    fontSize: 16,
    color: colors.text,
    flex: 1,
    textAlign: 'right',
  },
  itemShops: {
    fontFamily: 'Tajawal_400Regular',
    fontSize: 13,
    color: colors.textSecondary,
    marginLeft: spacing.sm,
  },
  separator: { height: 1, backgroundColor: colors.surface },
})
