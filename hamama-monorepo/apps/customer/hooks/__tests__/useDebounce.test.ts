/**
 * useDebounce tests — Story 3.4 Task 10.1
 */
import { renderHook, act } from '@testing-library/react-hooks'
import { useDebounce } from '../useDebounce'

jest.useFakeTimers()

describe('useDebounce', () => {
  it('returns debounced value after delay', () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      { initialProps: { value: '', delay: 300 } },
    )

    expect(result.current).toBe('')

    // Update the value
    rerender({ value: 'hello', delay: 300 })

    // Before the delay, still returns old value
    expect(result.current).toBe('')

    // Advance timers by 300ms
    act(() => {
      jest.advanceTimersByTime(300)
    })

    // Now returns the new value
    expect(result.current).toBe('hello')
  })

  it('resets timer on rapid changes', () => {
    const { result, rerender } = renderHook(
      ({ value }) => useDebounce(value, 300),
      { initialProps: { value: '' } },
    )

    rerender({ value: 'a' })
    act(() => { jest.advanceTimersByTime(100) })

    rerender({ value: 'ab' })
    act(() => { jest.advanceTimersByTime(100) })

    rerender({ value: 'abc' })
    act(() => { jest.advanceTimersByTime(299) })

    // Should still be empty, timer keeps resetting
    expect(result.current).toBe('')

    act(() => { jest.advanceTimersByTime(1) })

    // Now 300ms since last change
    expect(result.current).toBe('abc')
  })
})
