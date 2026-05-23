/**
 * useDebounce — Story 3.4 AC1
 *
 * Generic debounce hook. Delays updating the returned value
 * until the input value has been stable for `delayMs` milliseconds.
 *
 * @param value - The value to debounce
 * @param delayMs - Debounce delay in milliseconds (default 300ms)
 */
import { useState, useEffect } from 'react'

export function useDebounce<T>(value: T, delayMs: number = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value)
    }, delayMs)

    return () => {
      clearTimeout(timer)
    }
  }, [value, delayMs])

  return debouncedValue
}
