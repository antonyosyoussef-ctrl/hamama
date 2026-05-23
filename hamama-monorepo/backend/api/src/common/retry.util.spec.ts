/**
 * retryWithBackoff Unit Tests — Story 15-1
 */

import { retryWithBackoff } from '../retry.util'

// Suppress sleep delays in tests
jest.useFakeTimers()

describe('retryWithBackoff()', () => {
  afterEach(() => {
    jest.clearAllTimers()
    jest.useRealTimers()
    jest.useFakeTimers()
  })

  it('returns result on first success', async () => {
    const fn = jest.fn().mockResolvedValue('ok')
    const result = await retryWithBackoff(fn, { attempts: 3, delayMs: 100 })
    expect(result).toBe('ok')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('retries on error and returns result on second attempt', async () => {
    const fn = jest.fn()
      .mockRejectedValueOnce(new Error('transient'))
      .mockResolvedValueOnce('success')

    const promise = retryWithBackoff(fn, { attempts: 3, delayMs: 10 })
    // Advance past the sleep delay
    await jest.runAllTimersAsync()
    const result = await promise

    expect(result).toBe('success')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('throws last error after all attempts exhausted', async () => {
    const err = new Error('always fails')
    const fn = jest.fn().mockRejectedValue(err)

    const promise = retryWithBackoff(fn, { attempts: 3, delayMs: 10 })
    await jest.runAllTimersAsync()

    await expect(promise).rejects.toThrow('always fails')
    expect(fn).toHaveBeenCalledTimes(3)
  })

  it('does not retry when shouldRetry returns false', async () => {
    const err = { code: 'WALLET_INSUFFICIENT_BALANCE', message: 'no balance' }
    const fn = jest.fn().mockRejectedValue(err)

    const promise = retryWithBackoff(fn, {
      attempts: 3,
      delayMs: 10,
      shouldRetry: (e: unknown) => (e as { code?: string })?.code !== 'WALLET_INSUFFICIENT_BALANCE',
    })
    await jest.runAllTimersAsync()

    await expect(promise).rejects.toEqual(err)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('retries for errors not matching shouldRetry exclusion', async () => {
    const transientErr = { code: 'DB_TIMEOUT' }
    const fn = jest.fn()
      .mockRejectedValueOnce(transientErr)
      .mockResolvedValueOnce('good')

    const promise = retryWithBackoff(fn, {
      attempts: 3,
      delayMs: 10,
      shouldRetry: (e: unknown) => (e as { code?: string })?.code !== 'WALLET_INSUFFICIENT_BALANCE',
    })
    await jest.runAllTimersAsync()

    const result = await promise
    expect(result).toBe('good')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('doubles delay in exponential mode', async () => {
    const sleepSpy = jest.spyOn(global, 'setTimeout')
    const fn = jest.fn()
      .mockRejectedValueOnce(new Error('e1'))
      .mockRejectedValueOnce(new Error('e2'))
      .mockResolvedValueOnce('done')

    const promise = retryWithBackoff(fn, { attempts: 3, delayMs: 100, exponential: true })
    await jest.runAllTimersAsync()
    await promise

    // First delay: 100ms, second delay: 200ms
    const delays = sleepSpy.mock.calls.map((call) => call[1])
    expect(delays).toContain(100)
    expect(delays).toContain(200)
  })
})
