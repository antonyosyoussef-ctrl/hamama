import { TransformInterceptor } from './transform.interceptor'
import { ExecutionContext, CallHandler } from '@nestjs/common'
import { of } from 'rxjs'

/**
 * Unit Tests — TransformInterceptor
 * Story 1.1 AC5: All success responses wrapped in { data: T }
 */
describe('TransformInterceptor', () => {
  let interceptor: TransformInterceptor<unknown>
  let mockContext: ExecutionContext
  let mockCallHandler: CallHandler

  beforeEach(() => {
    interceptor = new TransformInterceptor()
    mockContext = {} as ExecutionContext
  })

  it('wraps a plain object response in { data }', (done) => {
    mockCallHandler = { handle: () => of({ status: 'ok' }) }

    interceptor.intercept(mockContext, mockCallHandler).subscribe((result) => {
      expect(result).toEqual({ data: { status: 'ok' } })
      done()
    })
  })

  it('wraps a string response in { data }', (done) => {
    mockCallHandler = { handle: () => of('hello') }

    interceptor.intercept(mockContext, mockCallHandler).subscribe((result) => {
      expect(result).toEqual({ data: 'hello' })
      done()
    })
  })

  it('wraps null in { data }', (done) => {
    mockCallHandler = { handle: () => of(null) }

    interceptor.intercept(mockContext, mockCallHandler).subscribe((result) => {
      expect(result).toEqual({ data: null })
      done()
    })
  })

  it('wraps an array response in { data }', (done) => {
    const arr = [1, 2, 3]
    mockCallHandler = { handle: () => of(arr) }

    interceptor.intercept(mockContext, mockCallHandler).subscribe((result) => {
      expect(result).toEqual({ data: [1, 2, 3] })
      done()
    })
  })

  it('wraps a number in { data }', (done) => {
    mockCallHandler = { handle: () => of(42) }

    interceptor.intercept(mockContext, mockCallHandler).subscribe((result) => {
      expect(result).toEqual({ data: 42 })
      done()
    })
  })

  it('does NOT double-wrap — wrapped result has no nested data.data', (done) => {
    mockCallHandler = { handle: () => of({ status: 'ok', timestamp: '2026-01-01T00:00:00.000Z' }) }

    interceptor.intercept(mockContext, mockCallHandler).subscribe((result) => {
      const typed = result as { data: Record<string, unknown> }
      expect(typed.data).not.toHaveProperty('data')
      done()
    })
  })
})
