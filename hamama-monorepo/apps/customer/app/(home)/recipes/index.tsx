/**
 * Recipe List Screen — Story 12.2: Recipe-to-Cart Bundles
 *
 * AC1: Shows recipe cards with Arabic title, servings, prep time, estimated price, and add-to-cart CTA.
 * NFR-05.3: Tap targets ≥ 48dp
 * NFR-05.4: RTL preserved
 * UX-DR21: Skeleton loading, not spinner
 */
import React from 'react'
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native'
import { useRouter } from 'expo-router'
import { lightColors as colors, spacing, SkeletonPlaceholder } from '@hamama/ui'
import { CartBadge } from '../../../components/CartBadge'
import { EmptyStateScreen } from '../../../components/EmptyStateScreen'
import { useRecipes } from '../../../hooks/useRecipes'
import type { RecipeSummary } from '@hamama/shared-types'

const SKELETON_COUNT = 4

function RecipeCardSkeleton() {
  return (
    <View style={styles.card}>
      <SkeletonPlaceholder width="70%" height={20} style={{ marginBottom: spacing.sm }} />
      <SkeletonPlaceholder width="40%" height={14} style={{ marginBottom: spacing.sm }} />
      <SkeletonPlaceholder width="50%" height={14} style={{ marginBottom: spacing.md }} />
      <SkeletonPlaceholder width="100%" height={44} />
    </View>
  )
}

function RecipeCard({
  recipe,
  onPress,
}: {
  recipe: RecipeSummary
  onPress: () => void
}) {
  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={`وصفة ${recipe.titleAr}، ${recipe.servings} أشخاص، ${recipe.prepTimeMinutes} دقيقة`}
    >
      <Text style={styles.cardTitle} numberOfLines={2}>
        {recipe.titleAr}
      </Text>
      <View style={styles.metaRow}>
        <Text style={styles.metaText}>🍽 {recipe.servings} أشخاص</Text>
        <Text style={styles.metaSep}>·</Text>
        <Text style={styles.metaText}>⏱ {recipe.prepTimeMinutes} دقيقة</Text>
      </View>
      {recipe.estimatedTotalPrice !== null && (
        <Text style={styles.estimatedPrice}>
          تقريباً {recipe.estimatedTotalPrice.toFixed(0)} ج.م
        </Text>
      )}
      <TouchableOpacity
        style={styles.ctaButton}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`ضيف مكونات وصفة ${recipe.titleAr}`}
      >
        <Text style={styles.ctaButtonText}>ضيف المكونات</Text>
      </TouchableOpacity>
    </View>
  )
}

export default function RecipeListScreen() {
  const router = useRouter()
  const { recipes, isLoading, refetch } = useRecipes()
  const [refreshing, setRefreshing] = React.useState(false)

  async function onRefresh() {
    setRefreshing(true)
    await refetch()
    setRefreshing(false)
  }

  function handleRecipePress(recipeId: string) {
    router.push(`/(home)/recipes/${recipeId}` as never)
  }

  if (isLoading) {
    return (
      <View style={styles.container}>
        <Text style={styles.pageTitle}>وصفات حمامة</Text>
        {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
          <RecipeCardSkeleton key={`sk-${i}`} />
        ))}
      </View>
    )
  }

  if (recipes.length === 0) {
    return (
      <View style={styles.container}>
        <Text style={styles.pageTitle}>وصفات حمامة</Text>
        <EmptyStateScreen variant="no-shops" />
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={recipes}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={<Text style={styles.pageTitle}>وصفات حمامة</Text>}
        renderItem={({ item }) => (
          <RecipeCard recipe={item} onPress={() => handleRecipePress(item.id)} />
        )}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      />
      <CartBadge />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    paddingBottom: spacing.xxl + spacing.xl,
  },
  pageTitle: {
    fontSize: 22,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.md,
    textAlign: 'right',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  cardTitle: {
    fontSize: 18,
    fontFamily: 'Tajawal_700Bold',
    color: colors.text,
    textAlign: 'right',
    marginBottom: spacing.xs,
  },
  metaRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    marginBottom: spacing.xs,
    gap: spacing.xs,
  },
  metaText: {
    fontSize: 13,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
  },
  metaSep: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  estimatedPrice: {
    fontSize: 14,
    fontFamily: 'Tajawal_400Regular',
    color: colors.textSecondary,
    textAlign: 'right',
    marginBottom: spacing.sm,
  },
  ctaButton: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  ctaButtonText: {
    fontSize: 16,
    fontFamily: 'Tajawal_700Bold',
    color: '#fff',
  },
})
