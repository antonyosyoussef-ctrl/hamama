import { HttpExceptionFilter } from './http-exception.filter'
import { HttpException, HttpStatus, ArgumentsHost } from '@nestjs/common'
import * as Sentry from '@sentry/nestjs'

// Mock @sentry/nestjs to prevent real Sentry calls in tests (Story 1.5 AC1)
// jest.mock is hoisted — factory must not reference outer variables
jest.mock('@sentry/nestjs', () => ({
  captureException: jest.fn(),
}))

/**
 * Unit Tests — HttpExceptionFilter
 * Story 1.1 AC5: All error responses structured as { statusCode, message, code, timestamp }
 * Story 1.5 AC1: Sentry.captureException called for HTTP 5xx errors
 */
describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter
  let mockResponse: {
    status: jest.Mock
    json: jest.Mock
  }
  let mockHost: ArgumentsHost

  beforeEach(() => {
    filter = new HttpExceptionFilter()
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    }
    mockHost = {
      switchToHttp: () => ({
        getResponse: () => mockResponse,
      }),
    } as unknown as ArgumentsHost
    jest.clearAllMocks()
  })

  it('handles HttpException with correct statusCode', () => {
    const exception = new HttpException('Not found', HttpStatus.NOT_FOUND)

    filter.catch(exception, mockHost)

    expect(mockResponse.status).toHaveBeenCalledWith(404)
    const body = mockResponse.json.mock.calls[0][0] as Record<string, unknown>
    expect(body.statusCode).toBe(404)
  })

  it('handles HttpException with correct message', () => {
    const exception = new HttpException('Forbidden', HttpStatus.FORBIDDEN)

    filter.catch(exception, mockHost)

    const body = mockResponse.json.mock.calls[0][0] as Record<string, unknown>
    expect(body.message).toBe('Forbidden')
  })

  it('handles unknown Error as 500 Internal Server Error', () => {
    const exception = new Error('Unhandled crash')

    filter.catch(exception, mockHost)

    expect(mockResponse.status).toHaveBeenCalledWith(500)
    const body = mockResponse.json.mock.calls[0][0] as Record<string, unknown>
    expect(body.statusCode).toBe(500)
    expect(body.message).toBe('Internal server error')
    expect(body.code).toBe('INTERNAL_ERROR')
  })

  it('response body always contains timestamp as ISO 8601 string', () => {
    const exception = new HttpException('Bad request', HttpStatus.BAD_REQUEST)

    filter.catch(exception, mockHost)

    const body = mockResponse.json.mock.calls[0][0] as Record<string, unknown>
    expect(typeof body.timestamp).toBe('string')
    const parsed = new Date(body.timestamp as string)
    expect(parsed.toISOString()).toBe(body.timestamp)
  })

  it('response body always contains a code field', () => {
    const exception = new HttpException('Unauthorized', HttpStatus.UNAUTHORIZED)

    filter.catch(exception, mockHost)

    const body = mockResponse.json.mock.calls[0][0] as Record<string, unknown>
    expect(body).toHaveProperty('code')
  })

  it('uses custom code from HttpException response object when provided', () => {
    const exception = new HttpException(
      { message: 'Custom error', code: 'CUSTOM_CODE_001' },
      HttpStatus.BAD_REQUEST,
    )

    filter.catch(exception, mockHost)

    const body = mockResponse.json.mock.calls[0][0] as Record<string, unknown>
    expect(body.code).toBe('CUSTOM_CODE_001')
  })

  it('falls back to INTERNAL_ERROR code when HttpException has no code in response', () => {
    const exception = new HttpException('Simple string exception', HttpStatus.BAD_REQUEST)

    filter.catch(exception, mockHost)

    const body = mockResponse.json.mock.calls[0][0] as Record<string, unknown>
    expect(body.code).toBe('INTERNAL_ERROR')
  })

  it('response body has exactly statusCode, message, code, timestamp fields', () => {
    const exception = new HttpException('Test', HttpStatus.BAD_REQUEST)

    filter.catch(exception, mockHost)

    const body = mockResponse.json.mock.calls[0][0] as Record<string, unknown>
    expect(Object.keys(body).sort()).toEqual(['code', 'message', 'statusCode', 'timestamp'])
  })

  // Story 1.5 AC1: Sentry captures 5xx errors
  it('calls Sentry.captureException for 500 Internal Server Error', () => {
    const exception = new Error('Unhandled crash')

    filter.catch(exception, mockHost)

    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    expect(Sentry.captureException).toHaveBeenCalledWith(exception)
  })

  it('calls Sentry.captureException for HttpException with 5xx status', () => {
    const exception = new HttpException('Service unavailable', HttpStatus.SERVICE_UNAVAILABLE)

    filter.catch(exception, mockHost)

    expect(Sentry.captureException).toHaveBeenCalledTimes(1)
    expect(Sentry.captureException).toHaveBeenCalledWith(exception)
  })

  it('does NOT call Sentry.captureException for 4xx client errors', () => {
    const exception = new HttpException('Not found', HttpStatus.NOT_FOUND)

    filter.catch(exception, mockHost)

    expect(Sentry.captureException).not.toHaveBeenCalled()
  })

  it('does NOT call Sentry.captureException for 401 Unauthorized', () => {
    const exception = new HttpException('Unauthorized', HttpStatus.UNAUTHORIZED)

    filter.catch(exception, mockHost)

    expect(Sentry.captureException).not.toHaveBeenCalled()
  })
})
