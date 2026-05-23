/**
 * retryWithBackoff — Story 15-1: Payment Retry
 *
 * Wraps an async function and retries it on error up to `attempts` times
 * with fixed or exponential delay between attempts.
 *
 * Usage:
 *   const result = await retryWithBackoff(() => someApiCall(), { attempts: 3, delayMs: 5000 })
 */

export interface RetryOptions {
  /** Maximum number of attempts (including the first). */
  attempts: number
  /** Delay in ms between attempts. If exponential=true, doubles each retry. */
  delayMs: number
  /** If true, doubles delayMs on each retry (1s → 2s → 4s). Default: false. */
  exponential?: boolean
  /** Optional predicate — if provided, only retries when it returns true for the error. */
  shouldRetry?: (err: unknown) => boolean
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  opts: RetryOptions,
): Promise<T> {
  const { attempts, exponential = false, shouldRetry } = opts
  let delayMs = opts.delayMs
  let lastError: unknown

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn()
    } catch (err) {
      lastError = err

      // If a shouldRetry predicate is given, only retry when it allows
      if (shouldRetry && !shouldRetry(err)) {
        throw err
      }

      if (attempt < attempts) {
        await sleep(delayMs)
        if (exponential) delayMs *= 2
      }
    }
  }

  throw lastError
}
