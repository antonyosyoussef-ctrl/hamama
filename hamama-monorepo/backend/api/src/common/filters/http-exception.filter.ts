import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common'
import { type Response } from 'express'
import * as Sentry from '@sentry/nestjs'

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp()
    const response = ctx.getResponse<Response>()

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : null

    let message: string
    if (exceptionResponse === null) {
      message = 'Internal server error'
    } else if (typeof exceptionResponse === 'string') {
      message = exceptionResponse
    } else {
      const responseObj = exceptionResponse as Record<string, unknown>
      const extracted = responseObj['message'] as string | undefined
      message =
        extracted ??
        (exception instanceof HttpException ? exception.message : 'Internal server error')
    }

    const code: string =
      exceptionResponse !== null
        ? ((exceptionResponse as Record<string, unknown>)['code'] as string | undefined) ??
          'INTERNAL_ERROR'
        : 'INTERNAL_ERROR'

    // Capture all 5xx errors in Sentry for backend monitoring (AC1)
    if (status >= 500) {
      Sentry.captureException(exception)
    }

    response.status(status).json({
      statusCode: status,
      message,
      code,
      timestamp: new Date().toISOString(),
    })
  }
}

