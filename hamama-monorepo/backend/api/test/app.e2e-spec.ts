import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus } from '@nestjs/common'
import * as request from 'supertest'
import { AppModule } from '../src/app.module'
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor'
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter'

/**
 * E2E Tests — Story 1.1: Turborepo Monorepo & Shared Types Foundation
 *
 * AC5 — Health Check Endpoint:
 *   - GET /api/v1/health returns HTTP 200
 *   - Response wrapped in { data: ... } by TransformInterceptor
 *   - Error responses structured by HttpExceptionFilter
 *
 * Integration coverage:
 *   - TransformInterceptor wraps all success responses
 *   - HttpExceptionFilter structures all error responses
 *   - Global prefix /api/v1 is applied to all routes
 */
describe('Story 1.1 — Foundation E2E Tests', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    app.setGlobalPrefix('api/v1')
    app.useGlobalInterceptors(new TransformInterceptor())
    app.useGlobalFilters(new HttpExceptionFilter())
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  // ─── AC5: Health Check Endpoint ───────────────────────────────────────────

  describe('AC5 — GET /api/v1/health', () => {
    it('returns HTTP 200', async () => {
      return request(app.getHttpServer())
        .get('/api/v1/health')
        .expect(HttpStatus.OK)
    })

    it('response is wrapped in { data: ... } by TransformInterceptor', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200)
      expect(res.body).toHaveProperty('data')
      expect(typeof res.body.data).toBe('object')
    })

    it('response.data contains status = "ok"', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200)
      expect(res.body.data).toHaveProperty('status', 'ok')
    })

    it('response.data contains a valid ISO 8601 timestamp', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200)
      const { timestamp } = res.body.data as { timestamp: string }
      expect(typeof timestamp).toBe('string')
      const parsed = new Date(timestamp)
      expect(parsed.toISOString()).toBe(timestamp)
    })

    it('response.data contains exactly the expected fields', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200)
      const data = res.body.data as Record<string, unknown>
      expect(Object.keys(data).sort()).toEqual(['status', 'timestamp'].sort())
    })

    it('responds within 2000ms (well inside 30s Docker start-period)', async () => {
      const start = Date.now()
      await request(app.getHttpServer()).get('/api/v1/health').expect(200)
      expect(Date.now() - start).toBeLessThan(2000)
    })
  })

  // ─── AC1: Global prefix /api/v1 enforced ──────────────────────────────────

  describe('AC1 — Global prefix /api/v1', () => {
    it('GET /health (no prefix) returns 404', async () => {
      return request(app.getHttpServer())
        .get('/health')
        .expect(HttpStatus.NOT_FOUND)
    })

    it('GET / (root) returns 404', async () => {
      return request(app.getHttpServer())
        .get('/')
        .expect(HttpStatus.NOT_FOUND)
    })
  })

  // ─── HttpExceptionFilter: error response structure ────────────────────────

  describe('HttpExceptionFilter — structured error responses', () => {
    it('404 response contains statusCode, message, code, timestamp fields', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/nonexistent-route')
        .expect(HttpStatus.NOT_FOUND)

      expect(res.body).toHaveProperty('statusCode', 404)
      expect(res.body).toHaveProperty('message')
      expect(res.body).toHaveProperty('code')
      expect(res.body).toHaveProperty('timestamp')
      expect(typeof res.body.timestamp).toBe('string')
      expect(new Date(res.body.timestamp as string).toISOString()).toBe(res.body.timestamp)
    })

    it('404 error response is NOT wrapped in { data: ... }', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/nonexistent-route')
        .expect(HttpStatus.NOT_FOUND)

      expect(res.body).not.toHaveProperty('data')
    })
  })

  // ─── TransformInterceptor: no double-wrapping ─────────────────────────────

  describe('TransformInterceptor — response wrapper', () => {
    it('health response has exactly one level of data wrapping (no { data: { data: ... } })', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200)
      expect(res.body.data).not.toHaveProperty('data')
    })
  })
})
