/**
 * EmptyStateScreen config unit tests — Story 10.4 (@hamama/ui)
 *
 * Tests variant exports and type shape without React rendering (Node test env).
 * Full render + interaction tests live in apps/customer/components/__tests__/EmptyStateScreen.test.tsx.
 */
import { EmptyStateScreen } from '../components/EmptyStateScreen'
import type { EmptyStateVariant, EmptyStateScreenProps } from '../components/EmptyStateScreen'

describe('EmptyStateScreen exports (@hamama/ui)', () => {
  it('is exported as a function component', () => {
    expect(typeof EmptyStateScreen).toBe('function')
  })

  it('EmptyStateVariant type includes all five variants', () => {
    // Compile-time check — if any variant is missing, TypeScript raises an error
    const variants: EmptyStateVariant[] = [
      'no-shops',
      'no-results',
      'no-history',
      'merchant-no-earnings',
      'offline',
    ]
    expect(variants).toHaveLength(5)
  })

  it('EmptyStateScreenProps allows optional query, onAction and testID', () => {
    // Type-level only — constructing a props object should not require optional fields
    const minimalProps: EmptyStateScreenProps = { variant: 'offline' }
    expect(minimalProps.variant).toBe('offline')
    expect(minimalProps.query).toBeUndefined()
    expect(minimalProps.onAction).toBeUndefined()
    expect(minimalProps.testID).toBeUndefined()
  })

  it('EmptyStateScreenProps accepts query for no-results variant', () => {
    const props: EmptyStateScreenProps = { variant: 'no-results', query: 'شوكولاتة' }
    expect(props.query).toBe('شوكولاتة')
  })
})

