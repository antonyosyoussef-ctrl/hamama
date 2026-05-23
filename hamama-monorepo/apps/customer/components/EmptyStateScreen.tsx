/**
 * EmptyStateScreen — re-export from @hamama/ui (Story 10.4)
 *
 * The component now lives in the shared @hamama/ui package so it can be used
 * by both the customer and merchant apps without duplicating markup or copy.
 *
 * All existing imports (variant="no-shops" | "no-results" | "no-history") continue
 * to work unchanged. New variants (merchant-no-earnings, offline) are also available.
 */
export { EmptyStateScreen } from '@hamama/ui'
export type { EmptyStateVariant, EmptyStateScreenProps } from '@hamama/ui'
