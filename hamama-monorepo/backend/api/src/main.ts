import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { loadEnvFile } from 'node:process'
import * as Sentry from '@sentry/nestjs'
import { nodeProfilingIntegration } from '@sentry/profiling-node'

const envPath = join(process.cwd(), '.env')
if (existsSync(envPath)) {
  loadEnvFile(envPath)
}

// Initialize Sentry BEFORE NestFactory.create — required by @sentry/nestjs
Sentry.init({
  dsn: process.env['SENTRY_DSN'],
  environment: process.env['SENTRY_ENVIRONMENT'] ?? 'development',
  integrations: [nodeProfilingIntegration()],
  // Lower sample rate in production to control cost — 10% of transactions traced
  tracesSampleRate: process.env['SENTRY_ENVIRONMENT'] === 'production' ? 0.1 : 1.0,
  profilesSampleRate: process.env['SENTRY_ENVIRONMENT'] === 'production' ? 0.1 : 1.0,
})

import { NestFactory } from '@nestjs/core'
import { ValidationPipe } from '@nestjs/common'
import { AppModule } from './app.module'
import { TransformInterceptor } from './common/interceptors/transform.interceptor'
import { HttpExceptionFilter } from './common/filters/http-exception.filter'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  app.setGlobalPrefix('api/v1')
  // Trust proxy — required for PaymobIpGuard (Story 4.3) to resolve the real client IP
  // from X-Forwarded-For when running behind Nginx/load balancer.
  // Value of 1 means trust the first proxy in the chain (our Nginx).
  const httpAdapter = app.getHttpAdapter()
  if ('set' in httpAdapter.getInstance()) {
    ;(httpAdapter.getInstance() as { set: (key: string, val: unknown) => void }).set(
      'trust proxy',
      1,
    )
  }
  // CORS — restrict origins in production via CORS_ORIGIN env var
  const allowedOrigin = process.env['CORS_ORIGIN'] ?? '*'
  app.enableCors({ origin: allowedOrigin, credentials: allowedOrigin !== '*' })
  // ValidationPipe — resolves deferred item from Story 1-1 code review
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))
  app.useGlobalInterceptors(new TransformInterceptor())
  app.useGlobalFilters(new HttpExceptionFilter())
  await app.listen(process.env['PORT'] ?? 3000)
}

bootstrap()
