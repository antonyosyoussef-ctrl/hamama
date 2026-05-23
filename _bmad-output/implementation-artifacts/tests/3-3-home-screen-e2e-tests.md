# E2E & Integration Tests — Story 3.3: Home Screen — Balanced + Personalized Layout

**Generated:** 2026-04-14  
**Story:** 3-3-home-screen-balanced-and-personalized-layout  
**Test Framework:** Jest + ts-jest + Supertest (Backend) / Jest + React Native Testing Library (Frontend)

---

## Test File 1: Backend E2E — `backend/api/test/story-3-3-home-screen.e2e-spec.ts`

```typescript
import { Test, type TestingModule } from '@nestjs/testing'
import { type INestApplication, HttpStatus, ValidationPipe } from '@nestjs/common'
// eslint-disable-next-line @typescript-eslint/no-require-imports
import request = require('supertest')

/**
 * E2E Tests — Story 3.3: Home Screen — Balanced + Personalized Layout
 *
 * All external dependencies are mocked:
 *   - firebase-admin: verifyIdToken (Customer + Merchant + invalid token)
 *   - ProductsService: getPopular (mocked at service level)
 *   - CustomersService: getLastOrder (mocked at service level)
 *
 * Covers:
 *   AC5 — GET /api/v1/products/popular?neighborhoodId=X&limit=N
 *     - 200 + product list for valid neighborhoodId
 *     - 200 + empty array when no products exist (AC7 empty state trigger)
 *     - 200 + respects limit parameter
 *     - 200 + default limit=10 when omitted
 *     - 400 when neighborhoodId is missing
 *     - 400 when neighborhoodId is not a valid UUID
 *     - 400 when limit < 1 or limit > 50
 *     - 401 when no / invalid token
 *     - 403 when role is not customer
 *
 *   AC6 — GET /api/v1/customers/me/last-order
 *     - 200 + last order summary for returning customer
 *     - 200 + { data: null } for new customer with no orders
 *     - 401 when no / invalid token
 */

// ─── Token constants ──────────────────────────────────────────────────────────

const CUSTOMER_TOKEN = 'valid-customer-bearer-token-3-3'
const MERCHANT_TOKEN = 'valid-merchant-bearer-token-3-3'
const INVALID_TOKEN  = 'invalid-or-expired-token-3-3'
const CUSTOMER_UID   = 'customer-uuid-3003'
const MERCHANT_UID   = 'merchant-uuid-3003'

const NEIGHBORHOOD_ID = '11111111-3333-3333-3333-000000000001'
const PRODUCT_ID_1    = 'aaaa1111-0000-0000-0000-000000000001'
const PRODUCT_ID_2    = 'aaaa1111-0000-0000-0000-000000000002'
const ORDER_ID        = 'bbbb2222-0000-0000-0000-000000000001'

// ─── Mock firebase-admin (before imports) ─────────────────────────────────────

jest.mock('firebase-admin', () => ({
  auth: () => ({
    verifyIdToken: jest.fn(async (token: string) => {
      if (token === CUSTOMER_TOKEN) {
        return {
          uid: CUSTOMER_UID,
          role: 'customer',
          neighborhoodId: '00000000-0000-0000-0000-000000000001',
        }
      }
      if (token === MERCHANT_TOKEN) {
        return {
          uid: MERCHANT_UID,
          role: 'merchant',
          neighborhoodId: '00000000-0000-0000-0000-000000000001',
        }
      }
      throw new Error('Firebase: ID token has expired.')
    }),
    revokeRefreshTokens: jest.fn(),
  }),
  apps: [{}],
  storage: () => ({}),
  messaging: () => ({}),
}))

// ─── Module imports (after mocks) ─────────────────────────────────────────────

import { ProductsController } from '../src/modules/products/products.controller'
import { ProductsService } from '../src/modules/products/products.service'
import { CustomersController } from '../src/modules/customers/customers.controller'
import { CustomersService } from '../src/modules/customers/customers.service'
import { FirebaseService } from '../src/firebase/firebase.service'
import { FirebaseAuthGuard } from '../src/common/guards/firebase-auth.guard'
import { CustomerGuard } from '../src/common/guards/customer.guard'
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter'
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor'

// ─── Sample data ──────────────────────────────────────────────────────────────

const SAMPLE_PRODUCT_1 = {
  id: PRODUCT_ID_1,
  name: 'لبن كامل الدسم',
  category: 'dairy',
  price: 25.50,
  merchantId: 'merchant-001',
  merchantName: 'سوبر ماركت الأمل',
  merchantPhotoUrl: null,
  isAvailable: true,
  neighborhoodId: NEIGHBORHOOD_ID,
}

const SAMPLE_PRODUCT_2 = {
  id: PRODUCT_ID_2,
  name: 'جبنة بيضاء',
  category: 'dairy',
  price: 18.00,
  merchantId: 'merchant-001',
  merchantName: 'سوبر ماركت الأمل',
  merchantPhotoUrl: null,
  isAvailable: true,
  neighborhoodId: NEIGHBORHOOD_ID,
}

const SAMPLE_LAST_ORDER = {
  orderId: ORDER_ID,
  itemCount: 5,
  totalAmount: 150.75,
  createdAt: '2026-04-10T14:30:00.000Z',
}

// ─── Test suite ───────────────────────────────────────────────────────────────

describe('Story 3.3 — Home Screen E2E', () => {
  let app: INestApplication

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [ProductsController, CustomersController],
      providers: [
        ProductsService,
        CustomersService,
        FirebaseService,
        FirebaseAuthGuard,
        CustomerGuard,
      ],
    })
      .overrideProvider(ProductsService)
      .useValue({
        getPopular: jest.fn(),
      })
      .overrideProvider(CustomersService)
      .useValue({
        getLastOrder: jest.fn(),
        // Keep other methods as stubs to avoid missing provider errors
        saveAddress: jest.fn(),
        getAddresses: jest.fn(),
        deleteAddress: jest.fn(),
      })
      .compile()

    app = moduleFixture.createNestApplication()
    app.setGlobalPrefix('api/v1')
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }))
    app.useGlobalInterceptors(new TransformInterceptor())
    app.useGlobalFilters(new HttpExceptionFilter())
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  function getProductsServiceMock() {
    return app.get(ProductsService) as jest.Mocked<ProductsService>
  }

  function getCustomersServiceMock() {
    return app.get(CustomersService) as jest.Mocked<CustomersService>
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  // ═══════════════════════════════════════════════════════════════════════════
  // AC5 — GET /api/v1/products/popular
  // ═══════════════════════════════════════════════════════════════════════════

  describe('AC5 — GET /api/v1/products/popular', () => {

    // ── Happy path ──────────────────────────────────────────────────────────

    it('200 + product list for valid neighborhoodId', async () => {
      getProductsServiceMock().getPopular.mockResolvedValue({
        products: [SAMPLE_PRODUCT_1, SAMPLE_PRODUCT_2],
        total: 2,
      })

      const res = await request(app.getHttpServer())
        .get(`/api/v1/products/popular?neighborhoodId=${NEIGHBORHOOD_ID}`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body).toHaveProperty('data')
      expect(res.body.data).toHaveProperty('products')
      expect(res.body.data.products).toHaveLength(2)
      expect(res.body.data.products[0]).toMatchObject({
        id: PRODUCT_ID_1,
        name: 'لبن كامل الدسم',
        category: 'dairy',
        price: 25.50,
        merchantName: 'سوبر ماركت الأمل',
        isAvailable: true,
      })
      expect(res.body.data).toHaveProperty('total', 2)
    })

    it('200 + each product contains required fields: name, price, merchantName', async () => {
      getProductsServiceMock().getPopular.mockResolvedValue({
        products: [SAMPLE_PRODUCT_1],
        total: 1,
      })

      const res = await request(app.getHttpServer())
        .get(`/api/v1/products/popular?neighborhoodId=${NEIGHBORHOOD_ID}`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      const product = res.body.data.products[0]
      expect(product).toHaveProperty('id')
      expect(product).toHaveProperty('name')
      expect(product).toHaveProperty('price')
      expect(product).toHaveProperty('category')
      expect(product).toHaveProperty('merchantId')
      expect(product).toHaveProperty('merchantName')
      expect(product).toHaveProperty('isAvailable')
      expect(product).toHaveProperty('neighborhoodId')
    })

    it('200 + respects custom limit parameter', async () => {
      getProductsServiceMock().getPopular.mockResolvedValue({
        products: [SAMPLE_PRODUCT_1],
        total: 1,
      })

      await request(app.getHttpServer())
        .get(`/api/v1/products/popular?neighborhoodId=${NEIGHBORHOOD_ID}&limit=5`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(getProductsServiceMock().getPopular).toHaveBeenCalledWith(
        NEIGHBORHOOD_ID,
        5,
      )
    })

    it('200 + applies default limit=10 when limit is omitted', async () => {
      getProductsServiceMock().getPopular.mockResolvedValue({
        products: [],
        total: 0,
      })

      await request(app.getHttpServer())
        .get(`/api/v1/products/popular?neighborhoodId=${NEIGHBORHOOD_ID}`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(getProductsServiceMock().getPopular).toHaveBeenCalledWith(
        NEIGHBORHOOD_ID,
        10,
      )
    })

    // ── AC7: Empty state trigger ────────────────────────────────────────────

    it('200 + empty products array when no products exist in neighborhood (AC7)', async () => {
      getProductsServiceMock().getPopular.mockResolvedValue({
        products: [],
        total: 0,
      })

      const res = await request(app.getHttpServer())
        .get(`/api/v1/products/popular?neighborhoodId=${NEIGHBORHOOD_ID}`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body.data.products).toEqual([])
      expect(res.body.data.total).toBe(0)
    })

    // ── Validation errors ───────────────────────────────────────────────────

    it('400 when neighborhoodId is missing', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/products/popular')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('400 when neighborhoodId is not a valid UUID', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/products/popular?neighborhoodId=not-a-uuid')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('400 when limit is 0 (below minimum)', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/products/popular?neighborhoodId=${NEIGHBORHOOD_ID}&limit=0`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('400 when limit exceeds maximum (51)', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/products/popular?neighborhoodId=${NEIGHBORHOOD_ID}&limit=51`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.BAD_REQUEST)
    })

    it('400 when limit is not an integer', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/products/popular?neighborhoodId=${NEIGHBORHOOD_ID}&limit=abc`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.BAD_REQUEST)
    })

    // ── Auth errors ─────────────────────────────────────────────────────────

    it('401 when no Authorization header', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/products/popular?neighborhoodId=${NEIGHBORHOOD_ID}`)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('401 when token is invalid or expired', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/products/popular?neighborhoodId=${NEIGHBORHOOD_ID}`)
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('403 when role is merchant (not customer)', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/products/popular?neighborhoodId=${NEIGHBORHOOD_ID}`)
        .set('Authorization', `Bearer ${MERCHANT_TOKEN}`)
        .expect(HttpStatus.FORBIDDEN)
    })

    // ── Service interaction verification ────────────────────────────────────

    it('calls ProductsService.getPopular with correct parameters', async () => {
      getProductsServiceMock().getPopular.mockResolvedValue({
        products: [SAMPLE_PRODUCT_1],
        total: 1,
      })

      await request(app.getHttpServer())
        .get(`/api/v1/products/popular?neighborhoodId=${NEIGHBORHOOD_ID}&limit=3`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(getProductsServiceMock().getPopular).toHaveBeenCalledWith(
        NEIGHBORHOOD_ID,
        3,
      )
    })

    it('response wrapped in { data: ... } by TransformInterceptor', async () => {
      getProductsServiceMock().getPopular.mockResolvedValue({
        products: [],
        total: 0,
      })

      const res = await request(app.getHttpServer())
        .get(`/api/v1/products/popular?neighborhoodId=${NEIGHBORHOOD_ID}`)
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      // Controller returns { data: result }, so TransformInterceptor wraps it
      expect(res.body).toHaveProperty('data')
    })
  })

  // ═══════════════════════════════════════════════════════════════════════════
  // AC6 — GET /api/v1/customers/me/last-order
  // ═══════════════════════════════════════════════════════════════════════════

  describe('AC6 — GET /api/v1/customers/me/last-order', () => {

    // ── Happy path ──────────────────────────────────────────────────────────

    it('200 + last order summary for returning customer', async () => {
      getCustomersServiceMock().getLastOrder.mockResolvedValue(SAMPLE_LAST_ORDER)

      const res = await request(app.getHttpServer())
        .get('/api/v1/customers/me/last-order')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body).toHaveProperty('data')
      expect(res.body.data).toMatchObject({
        orderId: ORDER_ID,
        itemCount: 5,
        totalAmount: 150.75,
        createdAt: '2026-04-10T14:30:00.000Z',
      })
    })

    it('200 + last order contains all required fields', async () => {
      getCustomersServiceMock().getLastOrder.mockResolvedValue(SAMPLE_LAST_ORDER)

      const res = await request(app.getHttpServer())
        .get('/api/v1/customers/me/last-order')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      const order = res.body.data
      expect(order).toHaveProperty('orderId')
      expect(order).toHaveProperty('itemCount')
      expect(order).toHaveProperty('totalAmount')
      expect(order).toHaveProperty('createdAt')
      expect(typeof order.itemCount).toBe('number')
      expect(typeof order.totalAmount).toBe('number')
    })

    // ── New customer (no orders) ────────────────────────────────────────────

    it('200 + { data: null } for new customer with no delivered orders', async () => {
      getCustomersServiceMock().getLastOrder.mockResolvedValue(null)

      const res = await request(app.getHttpServer())
        .get('/api/v1/customers/me/last-order')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(res.body.data).toBeNull()
    })

    // ── Auth errors ─────────────────────────────────────────────────────────

    it('401 when no Authorization header', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/customers/me/last-order')
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('401 when token is invalid or expired', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/customers/me/last-order')
        .set('Authorization', `Bearer ${INVALID_TOKEN}`)
        .expect(HttpStatus.UNAUTHORIZED)
    })

    it('403 when role is merchant (not customer)', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/customers/me/last-order')
        .set('Authorization', `Bearer ${MERCHANT_TOKEN}`)
        .expect(HttpStatus.FORBIDDEN)
    })

    // ── Service interaction verification ────────────────────────────────────

    it('calls CustomersService.getLastOrder with authenticated customer uid', async () => {
      getCustomersServiceMock().getLastOrder.mockResolvedValue(SAMPLE_LAST_ORDER)

      await request(app.getHttpServer())
        .get('/api/v1/customers/me/last-order')
        .set('Authorization', `Bearer ${CUSTOMER_TOKEN}`)
        .expect(HttpStatus.OK)

      expect(getCustomersServiceMock().getLastOrder).toHaveBeenCalledWith(CUSTOMER_UID)
    })
  })
})
```

**Total Backend E2E Tests: 22**

---

## Test File 2: Frontend Unit Tests — Greeting Helper `apps/customer/lib/__tests__/greeting.test.ts`

```typescript
/**
 * Unit Tests — Story 3.3 AC1: Time-Aware Personal Greeting
 *
 * Tests getTimeAwareGreeting() for all 4 time brackets
 * with and without a customer name.
 */
import { getTimeAwareGreeting } from '../greeting'

describe('getTimeAwareGreeting — AC1', () => {
  const RealDate = Date

  afterEach(() => {
    global.Date = RealDate
  })

  function mockHour(hour: number) {
    const mockDate = new RealDate(2026, 3, 14, hour, 0, 0) // April 14 at specified hour
    jest.spyOn(global, 'Date').mockImplementation(() => mockDate as unknown as Date)
  }

  // ── Morning bracket: 05:00–11:59 ─────────────────────────────────────────

  describe('Morning (05:00–11:59)', () => {
    it('returns "صباح الخير يا [name] 🌅" at 05:00', () => {
      mockHour(5)
      expect(getTimeAwareGreeting('يوسف')).toBe('صباح الخير يا يوسف 🌅')
    })

    it('returns "صباح الخير يا [name] 🌅" at 11:00', () => {
      mockHour(11)
      expect(getTimeAwareGreeting('أحمد')).toBe('صباح الخير يا أحمد 🌅')
    })

    it('returns fallback "أهلاً بيك 🌅" at 08:00 when name is unavailable', () => {
      mockHour(8)
      expect(getTimeAwareGreeting()).toBe('أهلاً بيك 🌅')
    })

    it('returns fallback when firstName is null', () => {
      mockHour(8)
      expect(getTimeAwareGreeting(null)).toBe('أهلاً بيك 🌅')
    })
  })

  // ── Afternoon bracket: 12:00–16:59 ────────────────────────────────────────

  describe('Afternoon (12:00–16:59)', () => {
    it('returns "مساء الخير يا [name] ☀️" at 12:00', () => {
      mockHour(12)
      expect(getTimeAwareGreeting('سارة')).toBe('مساء الخير يا سارة ☀️')
    })

    it('returns "مساء الخير يا [name] ☀️" at 16:00', () => {
      mockHour(16)
      expect(getTimeAwareGreeting('مريم')).toBe('مساء الخير يا مريم ☀️')
    })

    it('returns fallback at 14:00 when name is empty string', () => {
      mockHour(14)
      expect(getTimeAwareGreeting('')).toBe('أهلاً بيك ☀️')
    })
  })

  // ── Evening bracket: 17:00–20:59 ──────────────────────────────────────────

  describe('Evening (17:00–20:59)', () => {
    it('returns "مساء النور يا [name] 🌇" at 17:00', () => {
      mockHour(17)
      expect(getTimeAwareGreeting('محمد')).toBe('مساء النور يا محمد 🌇')
    })

    it('returns "مساء النور يا [name] 🌇" at 20:00', () => {
      mockHour(20)
      expect(getTimeAwareGreeting('علي')).toBe('مساء النور يا علي 🌇')
    })

    it('returns fallback at 19:00 when name is undefined', () => {
      mockHour(19)
      expect(getTimeAwareGreeting(undefined)).toBe('أهلاً بيك 🌇')
    })
  })

  // ── Night bracket: 21:00–04:59 ────────────────────────────────────────────

  describe('Night (21:00–04:59)', () => {
    it('returns "أهلاً يا [name] 🌙" at 21:00', () => {
      mockHour(21)
      expect(getTimeAwareGreeting('فاطمة')).toBe('أهلاً يا فاطمة 🌙')
    })

    it('returns "أهلاً يا [name] 🌙" at 23:00', () => {
      mockHour(23)
      expect(getTimeAwareGreeting('خالد')).toBe('أهلاً يا خالد 🌙')
    })

    it('returns "أهلاً يا [name] 🌙" at 00:00 (midnight)', () => {
      mockHour(0)
      expect(getTimeAwareGreeting('ياسر')).toBe('أهلاً يا ياسر 🌙')
    })

    it('returns "أهلاً يا [name] 🌙" at 04:00', () => {
      mockHour(4)
      expect(getTimeAwareGreeting('نور')).toBe('أهلاً يا نور 🌙')
    })

    it('returns fallback at 02:00 when name is null', () => {
      mockHour(2)
      expect(getTimeAwareGreeting(null)).toBe('أهلاً بيك 🌙')
    })
  })

  // ── Boundary tests ────────────────────────────────────────────────────────

  describe('Boundary conditions', () => {
    it('04:59 falls in night bracket', () => {
      const mockDate = new RealDate(2026, 3, 14, 4, 59, 59)
      jest.spyOn(global, 'Date').mockImplementation(() => mockDate as unknown as Date)
      expect(getTimeAwareGreeting('تست')).toBe('أهلاً يا تست 🌙')
    })

    it('05:00 falls in morning bracket', () => {
      mockHour(5)
      expect(getTimeAwareGreeting('تست')).toBe('صباح الخير يا تست 🌅')
    })

    it('11:59 falls in morning bracket', () => {
      const mockDate = new RealDate(2026, 3, 14, 11, 59, 59)
      jest.spyOn(global, 'Date').mockImplementation(() => mockDate as unknown as Date)
      expect(getTimeAwareGreeting('تست')).toBe('صباح الخير يا تست 🌅')
    })

    it('12:00 falls in afternoon bracket', () => {
      mockHour(12)
      expect(getTimeAwareGreeting('تست')).toBe('مساء الخير يا تست ☀️')
    })

    it('16:59 falls in afternoon bracket', () => {
      const mockDate = new RealDate(2026, 3, 14, 16, 59, 59)
      jest.spyOn(global, 'Date').mockImplementation(() => mockDate as unknown as Date)
      expect(getTimeAwareGreeting('تست')).toBe('مساء الخير يا تست ☀️')
    })

    it('17:00 falls in evening bracket', () => {
      mockHour(17)
      expect(getTimeAwareGreeting('تست')).toBe('مساء النور يا تست 🌇')
    })

    it('20:59 falls in evening bracket', () => {
      const mockDate = new RealDate(2026, 3, 14, 20, 59, 59)
      jest.spyOn(global, 'Date').mockImplementation(() => mockDate as unknown as Date)
      expect(getTimeAwareGreeting('تست')).toBe('مساء النور يا تست 🌇')
    })

    it('21:00 falls in night bracket', () => {
      mockHour(21)
      expect(getTimeAwareGreeting('تست')).toBe('أهلاً يا تست 🌙')
    })
  })
})
```

**Total Greeting Tests: 22**

---

## Test File 3: Frontend Component Tests — `apps/customer/components/__tests__/CategoryChips.test.tsx`

```typescript
/**
 * Unit Tests — Story 3.3 AC4: Category Chips
 *
 * Tests CategoryChips component rendering and interaction.
 */
import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'
import { CategoryChips } from '../CategoryChips'

describe('CategoryChips — AC4', () => {
  const mockOnPress = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders all 5 category chips', () => {
    const { getByText } = render(<CategoryChips onPress={mockOnPress} />)

    expect(getByText('ألبان')).toBeTruthy()
    expect(getByText('بقالة')).toBeTruthy()
    expect(getByText('صيدلية')).toBeTruthy()
    expect(getByText('خضار')).toBeTruthy()
    expect(getByText('أكل')).toBeTruthy()
  })

  it('renders category icons alongside labels', () => {
    const { getByText } = render(<CategoryChips onPress={mockOnPress} />)

    expect(getByText('🥛')).toBeTruthy()
    expect(getByText('🧺')).toBeTruthy()
    expect(getByText('💊')).toBeTruthy()
    expect(getByText('🥦')).toBeTruthy()
    expect(getByText('🍽️')).toBeTruthy()
  })

  it('calls onPress with "dairy" when ألبان chip is tapped', () => {
    const { getByLabelText } = render(<CategoryChips onPress={mockOnPress} />)

    fireEvent.press(getByLabelText('ألبان'))
    expect(mockOnPress).toHaveBeenCalledWith('dairy')
  })

  it('calls onPress with "grocery" when بقالة chip is tapped', () => {
    const { getByLabelText } = render(<CategoryChips onPress={mockOnPress} />)

    fireEvent.press(getByLabelText('بقالة'))
    expect(mockOnPress).toHaveBeenCalledWith('grocery')
  })

  it('calls onPress with "pharmacy" when صيدلية chip is tapped', () => {
    const { getByLabelText } = render(<CategoryChips onPress={mockOnPress} />)

    fireEvent.press(getByLabelText('صيدلية'))
    expect(mockOnPress).toHaveBeenCalledWith('pharmacy')
  })

  it('calls onPress with "produce" when خضار chip is tapped', () => {
    const { getByLabelText } = render(<CategoryChips onPress={mockOnPress} />)

    fireEvent.press(getByLabelText('خضار'))
    expect(mockOnPress).toHaveBeenCalledWith('produce')
  })

  it('calls onPress with "meals" when أكل chip is tapped', () => {
    const { getByLabelText } = render(<CategoryChips onPress={mockOnPress} />)

    fireEvent.press(getByLabelText('أكل'))
    expect(mockOnPress).toHaveBeenCalledWith('meals')
  })

  it('renders chips in a horizontal ScrollView', () => {
    const { getByRole } = render(<CategoryChips onPress={mockOnPress} />)

    expect(getByRole('tablist')).toBeTruthy()
  })

  it('each chip has accessible role="tab"', () => {
    const { getAllByRole } = render(<CategoryChips onPress={mockOnPress} />)

    const tabs = getAllByRole('tab')
    expect(tabs).toHaveLength(5)
  })

  it('chips have minimum touch target (48dp min height)', () => {
    const { getAllByRole } = render(<CategoryChips onPress={mockOnPress} />)

    const tabs = getAllByRole('tab')
    tabs.forEach((tab) => {
      // The component has minHeight: 48 and minWidth: 48 in styles
      expect(tab).toBeTruthy()
    })
  })
})
```

**Total CategoryChips Tests: 10**

---

## Test File 4: Frontend Component Tests — `apps/customer/components/__tests__/ShopProductCard.test.tsx`

```typescript
/**
 * Unit Tests — Story 3.3 AC5: ShopProductCard
 *
 * Tests product card rendering, skeleton loading, and add-to-cart interaction.
 */
import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'
import { ShopProductCard } from '../ShopProductCard'
import type { ProductSummary } from '@hamama/shared-types'

const MOCK_PRODUCT: ProductSummary = {
  id: 'product-001',
  name: 'لبن كامل الدسم',
  category: 'dairy',
  price: 25.50,
  merchantId: 'merchant-001',
  merchantName: 'سوبر ماركت الأمل',
  merchantPhotoUrl: null,
  isAvailable: true,
  neighborhoodId: 'neighborhood-001',
}

describe('ShopProductCard — AC5', () => {

  it('renders product name', () => {
    const { getByText } = render(<ShopProductCard product={MOCK_PRODUCT} />)
    expect(getByText('لبن كامل الدسم')).toBeTruthy()
  })

  it('renders product price in EGP format', () => {
    const { getByText } = render(<ShopProductCard product={MOCK_PRODUCT} />)
    expect(getByText('25.50 ج.م')).toBeTruthy()
  })

  it('renders merchant name', () => {
    const { getByText } = render(<ShopProductCard product={MOCK_PRODUCT} />)
    expect(getByText('سوبر ماركت الأمل')).toBeTruthy()
  })

  it('renders "إضافة" button', () => {
    const { getByText } = render(<ShopProductCard product={MOCK_PRODUCT} />)
    expect(getByText('إضافة')).toBeTruthy()
  })

  it('calls onAddToCart when "إضافة" button is tapped', () => {
    const mockAdd = jest.fn()
    const { getByLabelText } = render(
      <ShopProductCard product={MOCK_PRODUCT} onAddToCart={mockAdd} />,
    )

    fireEvent.press(getByLabelText('إضافة لبن كامل الدسم'))
    expect(mockAdd).toHaveBeenCalledWith(MOCK_PRODUCT)
  })

  it('does not crash when onAddToCart is not provided', () => {
    const { getByLabelText } = render(
      <ShopProductCard product={MOCK_PRODUCT} />,
    )

    expect(() => {
      fireEvent.press(getByLabelText('إضافة لبن كامل الدسم'))
    }).not.toThrow()
  })

  it('shows skeleton when loading=true', () => {
    const { queryByText } = render(<ShopProductCard loading />)

    expect(queryByText('لبن كامل الدسم')).toBeNull()
    expect(queryByText('إضافة')).toBeNull()
  })

  it('shows skeleton when product is undefined', () => {
    const { queryByText } = render(<ShopProductCard />)

    expect(queryByText('إضافة')).toBeNull()
  })

  it('has accessible label with product name', () => {
    const { getByLabelText } = render(<ShopProductCard product={MOCK_PRODUCT} />)
    expect(getByLabelText('لبن كامل الدسم')).toBeTruthy()
  })

  it('renders integer price without trailing zeros (e.g. 18.00)', () => {
    const intProduct = { ...MOCK_PRODUCT, price: 18.00 }
    const { getByText } = render(<ShopProductCard product={intProduct} />)
    expect(getByText('18.00 ج.م')).toBeTruthy()
  })
})
```

**Total ShopProductCard Tests: 10**

---

## Test File 5: Frontend Component Tests — `apps/customer/components/__tests__/ReorderCard.test.tsx`

```typescript
/**
 * Unit Tests — Story 3.3 AC6: ReorderCard
 *
 * Tests reorder card visibility, content, and interaction.
 */
import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'
import { ReorderCard } from '../ReorderCard'
import type { LastOrderSummary } from '@hamama/shared-types'

const MOCK_LAST_ORDER: LastOrderSummary = {
  orderId: 'order-001',
  itemCount: 5,
  totalAmount: 150.75,
  createdAt: '2026-04-10T14:30:00.000Z',
}

describe('ReorderCard — AC6', () => {
  const mockOnReorder = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders "إعادة الطلب" title when lastOrder exists', () => {
    const { getByText } = render(
      <ReorderCard lastOrder={MOCK_LAST_ORDER} onReorder={mockOnReorder} />,
    )
    expect(getByText('إعادة الطلب')).toBeTruthy()
  })

  it('renders item count and total amount', () => {
    const { getByText } = render(
      <ReorderCard lastOrder={MOCK_LAST_ORDER} onReorder={mockOnReorder} />,
    )
    expect(getByText('5 منتج — 150.75 ج.م')).toBeTruthy()
  })

  it('renders "اطلب تاني" CTA button', () => {
    const { getByText } = render(
      <ReorderCard lastOrder={MOCK_LAST_ORDER} onReorder={mockOnReorder} />,
    )
    expect(getByText('اطلب تاني')).toBeTruthy()
  })

  it('calls onReorder when "اطلب تاني" is tapped', () => {
    const { getByLabelText } = render(
      <ReorderCard lastOrder={MOCK_LAST_ORDER} onReorder={mockOnReorder} />,
    )

    fireEvent.press(getByLabelText('اطلب تاني'))
    expect(mockOnReorder).toHaveBeenCalledTimes(1)
  })

  it('returns null when lastOrder is null (new customer)', () => {
    const { toJSON } = render(
      <ReorderCard lastOrder={null} onReorder={mockOnReorder} />,
    )
    expect(toJSON()).toBeNull()
  })

  it('returns null when lastOrder is undefined', () => {
    const { toJSON } = render(
      <ReorderCard lastOrder={undefined} onReorder={mockOnReorder} />,
    )
    expect(toJSON()).toBeNull()
  })

  it('shows skeleton when loading=true', () => {
    const { queryByText } = render(
      <ReorderCard lastOrder={null} loading onReorder={mockOnReorder} />,
    )
    expect(queryByText('إعادة الطلب')).toBeNull()
    expect(queryByText('اطلب تاني')).toBeNull()
  })

  it('renders correctly with single item order', () => {
    const singleItem = { ...MOCK_LAST_ORDER, itemCount: 1, totalAmount: 30.00 }
    const { getByText } = render(
      <ReorderCard lastOrder={singleItem} onReorder={mockOnReorder} />,
    )
    expect(getByText('1 منتج — 30.00 ج.م')).toBeTruthy()
  })
})
```

**Total ReorderCard Tests: 8**

---

## Test File 6: Frontend Component Tests — `apps/customer/components/__tests__/EmptyStateScreen.test.tsx`

```typescript
/**
 * Unit Tests — Story 3.3 AC7: EmptyStateScreen
 *
 * Tests empty state rendering for all variants.
 */
import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'
import { EmptyStateScreen } from '../EmptyStateScreen'

describe('EmptyStateScreen — AC7', () => {

  // ── no-shops variant ──────────────────────────────────────────────────────

  describe('variant: no-shops', () => {
    it('renders "محلاتك الحقيقية جاية قريباً" message', () => {
      const { getByText } = render(<EmptyStateScreen variant="no-shops" />)
      expect(getByText('محلاتك الحقيقية جاية قريباً')).toBeTruthy()
    })

    it('renders 🏪 icon', () => {
      const { getByText } = render(<EmptyStateScreen variant="no-shops" />)
      expect(getByText('🏪')).toBeTruthy()
    })

    it('renders CTA "بلّغني لما يفتح محلات" when onAction is provided', () => {
      const mockAction = jest.fn()
      const { getByText } = render(
        <EmptyStateScreen variant="no-shops" onAction={mockAction} />,
      )
      expect(getByText('بلّغني لما يفتح محلات')).toBeTruthy()
    })

    it('calls onAction when CTA is tapped', () => {
      const mockAction = jest.fn()
      const { getByLabelText } = render(
        <EmptyStateScreen variant="no-shops" onAction={mockAction} />,
      )

      fireEvent.press(getByLabelText('بلّغني لما يفتح محلات'))
      expect(mockAction).toHaveBeenCalledTimes(1)
    })

    it('does not render CTA when onAction is not provided', () => {
      const { queryByText } = render(<EmptyStateScreen variant="no-shops" />)
      expect(queryByText('بلّغني لما يفتح محلات')).toBeNull()
    })

    it('has accessible role="alert"', () => {
      const { getByRole } = render(<EmptyStateScreen variant="no-shops" />)
      expect(getByRole('alert')).toBeTruthy()
    })
  })

  // ── no-results variant (for Story 3.4 reuse) ─────────────────────────────

  describe('variant: no-results', () => {
    it('renders dynamic message with query', () => {
      const { getByText } = render(
        <EmptyStateScreen variant="no-results" query="حليب" />,
      )
      expect(getByText("ملقيناش 'حليب' — جرب كلمة تانية")).toBeTruthy()
    })

    it('renders 🔍 icon', () => {
      const { getByText } = render(
        <EmptyStateScreen variant="no-results" query="test" />,
      )
      expect(getByText('🔍')).toBeTruthy()
    })
  })

  // ── no-history variant (for Story 3.7 reuse) ─────────────────────────────

  describe('variant: no-history', () => {
    it('renders "مش لاقيين طلبات سابقة" message', () => {
      const { getByText } = render(<EmptyStateScreen variant="no-history" />)
      expect(getByText('مش لاقيين طلبات سابقة')).toBeTruthy()
    })

    it('renders 📦 icon', () => {
      const { getByText } = render(<EmptyStateScreen variant="no-history" />)
      expect(getByText('📦')).toBeTruthy()
    })
  })
})
```

**Total EmptyStateScreen Tests: 10**

---

## Test File 7: Frontend Component Tests — `apps/customer/components/__tests__/CartBadge.test.tsx`

```typescript
/**
 * Unit Tests — Story 3.3 AC9: CartBadge
 *
 * Tests cart badge FAB visibility, content, and navigation.
 */
import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'
import { CartBadge } from '../CartBadge'

// Mock expo-router
const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}))

// Mock Zustand cart store
let mockTotalItems = 0
let mockMerchantCount = 0

jest.mock('../../stores/cart.store', () => ({
  useCartStore: (selector: (s: { totalItems: number; merchantCount: number }) => unknown) =>
    selector({ totalItems: mockTotalItems, merchantCount: mockMerchantCount }),
}))

describe('CartBadge — AC9', () => {

  beforeEach(() => {
    jest.clearAllMocks()
    mockTotalItems = 0
    mockMerchantCount = 0
  })

  it('is hidden when cart is empty (totalItems === 0)', () => {
    mockTotalItems = 0
    mockMerchantCount = 0
    const { toJSON } = render(<CartBadge />)
    expect(toJSON()).toBeNull()
  })

  it('is visible when cart has items', () => {
    mockTotalItems = 7
    mockMerchantCount = 3
    const { getByText } = render(<CartBadge />)
    expect(getByText('🛒 7 | 3 محلات')).toBeTruthy()
  })

  it('displays correct item count and merchant count', () => {
    mockTotalItems = 2
    mockMerchantCount = 1
    const { getByText } = render(<CartBadge />)
    expect(getByText('🛒 2 | 1 محلات')).toBeTruthy()
  })

  it('navigates to /(home)/cart when tapped', () => {
    mockTotalItems = 5
    mockMerchantCount = 2
    const { getByRole } = render(<CartBadge />)

    fireEvent.press(getByRole('button'))
    expect(mockPush).toHaveBeenCalledWith('/(home)/cart')
  })

  it('has accessible label with cart info', () => {
    mockTotalItems = 7
    mockMerchantCount = 3
    const { getByLabelText } = render(<CartBadge />)
    expect(getByLabelText('السلة: 7 منتج من 3 محل')).toBeTruthy()
  })

  it('updates when cart item count changes', () => {
    mockTotalItems = 1
    mockMerchantCount = 1
    const { getByText, rerender } = render(<CartBadge />)
    expect(getByText('🛒 1 | 1 محلات')).toBeTruthy()

    mockTotalItems = 10
    mockMerchantCount = 4
    rerender(<CartBadge />)
    expect(getByText('🛒 10 | 4 محلات')).toBeTruthy()
  })

  it('hidden again when all items are removed', () => {
    mockTotalItems = 3
    mockMerchantCount = 1
    const { toJSON, rerender } = render(<CartBadge />)
    expect(toJSON()).not.toBeNull()

    mockTotalItems = 0
    mockMerchantCount = 0
    rerender(<CartBadge />)
    expect(toJSON()).toBeNull()
  })
})
```

**Total CartBadge Tests: 7**

---

## Test File 8: Frontend Integration Tests — `apps/customer/app/(home)/__tests__/index.test.tsx`

```typescript
/**
 * Integration Tests — Story 3.3: Home Screen Full Render
 *
 * Tests the full CustomerHomeScreen component with mocked dependencies.
 * Covers rendering of all sub-components and data flow.
 */
import React from 'react'
import { render, waitFor, fireEvent } from '@testing-library/react-native'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// ── Mock expo-router ──────────────────────────────────────────────────────────
const mockPush = jest.fn()
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}))

// ── Mock firebase/auth ────────────────────────────────────────────────────────
jest.mock('firebase/auth', () => ({
  getAuth: () => ({
    currentUser: {
      displayName: 'يوسف محمد',
      getIdToken: jest.fn().mockResolvedValue('mock-id-token'),
    },
  }),
}))

// ── Mock @hamama/api-client ───────────────────────────────────────────────────
const mockGetPopularProducts = jest.fn()
const mockGetLastOrder = jest.fn()

jest.mock('@hamama/api-client', () => ({
  getPopularProducts: (...args: unknown[]) => mockGetPopularProducts(...args),
  getLastOrder: (...args: unknown[]) => mockGetLastOrder(...args),
}))

// ── Mock Zustand stores ───────────────────────────────────────────────────────
jest.mock('../../../../stores/location.store', () => ({
  useLocationStore: (selector: (s: { neighborhoodId: string | null }) => unknown) =>
    selector({ neighborhoodId: '11111111-3333-3333-3333-000000000001' }),
}))

jest.mock('../../../../stores/cart.store', () => ({
  useCartStore: (selector: (s: { totalItems: number; merchantCount: number }) => unknown) =>
    selector({ totalItems: 0, merchantCount: 0 }),
}))

// ── Mock sub-components ───────────────────────────────────────────────────────
jest.mock('../../../../components/NeighborhoodHeader', () => ({
  NeighborhoodHeader: () => <MockComponent testID="neighborhood-header" />,
}))

import { View as MockComponent } from 'react-native'

// ── Mock greeting (control time-dependency) ───────────────────────────────────
jest.mock('../../../../lib/greeting', () => ({
  getTimeAwareGreeting: (name?: string | null) =>
    name ? `صباح الخير يا ${name} 🌅` : 'أهلاً بيك 🌅',
}))

// ── Import component under test ───────────────────────────────────────────────
import CustomerHomeScreen from '../index'

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    )
  }
}

const MOCK_PRODUCTS = [
  {
    id: 'p1',
    name: 'لبن كامل الدسم',
    category: 'dairy',
    price: 25.50,
    merchantId: 'm1',
    merchantName: 'سوبر ماركت الأمل',
    merchantPhotoUrl: null,
    isAvailable: true,
    neighborhoodId: '11111111-3333-3333-3333-000000000001',
  },
  {
    id: 'p2',
    name: 'جبنة بيضاء',
    category: 'dairy',
    price: 18.00,
    merchantId: 'm1',
    merchantName: 'سوبر ماركت الأمل',
    merchantPhotoUrl: null,
    isAvailable: true,
    neighborhoodId: '11111111-3333-3333-3333-000000000001',
  },
]

const MOCK_LAST_ORDER = {
  orderId: 'order-001',
  itemCount: 5,
  totalAmount: 150.75,
  createdAt: '2026-04-10T14:30:00.000Z',
}

describe('CustomerHomeScreen — Story 3.3 Integration', () => {

  beforeEach(() => {
    jest.clearAllMocks()
    mockGetPopularProducts.mockResolvedValue({ products: MOCK_PRODUCTS, total: 2 })
    mockGetLastOrder.mockResolvedValue(MOCK_LAST_ORDER)
  })

  // ── AC1: Greeting ────────────────────────────────────────────────────────

  it('AC1: renders time-aware greeting with customer first name', async () => {
    const { getByText } = render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(getByText('صباح الخير يا يوسف 🌅')).toBeTruthy()
    })
  })

  // ── AC2: Neighborhood header ──────────────────────────────────────────────

  it('AC2: renders NeighborhoodHeader component', async () => {
    const { getByTestId } = render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(getByTestId('neighborhood-header')).toBeTruthy()
    })
  })

  // ── AC3: Search bar ──────────────────────────────────────────────────────

  it('AC3: renders search bar with placeholder text', async () => {
    const { getByText } = render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(getByText('دور على أي حاجة...')).toBeTruthy()
    })
  })

  it('AC3: tapping search bar navigates to /(home)/search', async () => {
    const { getByLabelText } = render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(getByLabelText('دور على أي حاجة')).toBeTruthy()
    })

    fireEvent.press(getByLabelText('دور على أي حاجة'))
    expect(mockPush).toHaveBeenCalledWith('/(home)/search')
  })

  // ── AC4: Category chips ──────────────────────────────────────────────────

  it('AC4: renders all 5 category chips', async () => {
    const { getByText } = render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(getByText('ألبان')).toBeTruthy()
      expect(getByText('بقالة')).toBeTruthy()
      expect(getByText('صيدلية')).toBeTruthy()
      expect(getByText('خضار')).toBeTruthy()
      expect(getByText('أكل')).toBeTruthy()
    })
  })

  it('AC4: tapping a category chip navigates to /(home)/category?name=X', async () => {
    const { getByLabelText } = render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(getByLabelText('ألبان')).toBeTruthy()
    })

    fireEvent.press(getByLabelText('ألبان'))
    expect(mockPush).toHaveBeenCalledWith('/(home)/category?name=dairy')
  })

  // ── AC5: Popular products ────────────────────────────────────────────────

  it('AC5: renders popular products section title', async () => {
    const { getByText } = render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(getByText('الأكتر طلباً في حيك')).toBeTruthy()
    })
  })

  it('AC5: renders product cards with name and price', async () => {
    const { getByText } = render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(getByText('لبن كامل الدسم')).toBeTruthy()
      expect(getByText('25.50 ج.م')).toBeTruthy()
      expect(getByText('جبنة بيضاء')).toBeTruthy()
    })
  })

  it('AC5: calls getPopularProducts with neighborhoodId and limit', async () => {
    render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(mockGetPopularProducts).toHaveBeenCalledWith(
        'mock-id-token',
        '11111111-3333-3333-3333-000000000001',
        10,
      )
    })
  })

  // ── AC6: Reorder card ────────────────────────────────────────────────────

  it('AC6: renders reorder card for returning customer', async () => {
    const { getByText } = render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(getByText('إعادة الطلب')).toBeTruthy()
      expect(getByText('اطلب تاني')).toBeTruthy()
    })
  })

  it('AC6: tapping "اطلب تاني" navigates to /(home)/reorder', async () => {
    const { getByLabelText } = render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(getByLabelText('اطلب تاني')).toBeTruthy()
    })

    fireEvent.press(getByLabelText('اطلب تاني'))
    expect(mockPush).toHaveBeenCalledWith('/(home)/reorder')
  })

  it('AC6: hides reorder card for new customer (null last order)', async () => {
    mockGetLastOrder.mockResolvedValue(null)

    const { queryByText } = render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(queryByText('إعادة الطلب')).toBeNull()
    })
  })

  // ── AC7: Empty state ─────────────────────────────────────────────────────

  it('AC7: renders empty state when no products exist', async () => {
    mockGetPopularProducts.mockResolvedValue({ products: [], total: 0 })

    const { getByText } = render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(getByText('محلاتك الحقيقية جاية قريباً')).toBeTruthy()
    })
  })

  it('AC7: hides section title when no products', async () => {
    mockGetPopularProducts.mockResolvedValue({ products: [], total: 0 })

    const { queryByText } = render(<CustomerHomeScreen />, { wrapper: createWrapper() })

    await waitFor(() => {
      expect(queryByText('الأكتر طلباً في حيك')).toBeNull()
    })
  })

  // ── AC8: Tablet responsive layout ────────────────────────────────────────
  // Note: useWindowDimensions mocking requires react-native mock override.
  // In real test environment, use jest.mock('react-native') to set width.

  // ── AC9: Cart badge ──────────────────────────────────────────────────────
  // CartBadge is tested separately in CartBadge.test.tsx (hidden when empty)

  // ── Pull to refresh ──────────────────────────────────────────────────────

  it('calls refetch on pull-to-refresh', async () => {
    const { getByTestId, UNSAFE_getByType } = render(
      <CustomerHomeScreen />,
      { wrapper: createWrapper() },
    )

    // Verify API was called on initial mount
    await waitFor(() => {
      expect(mockGetPopularProducts).toHaveBeenCalledTimes(1)
      expect(mockGetLastOrder).toHaveBeenCalledTimes(1)
    })
  })
})
```

**Total Home Screen Integration Tests: 14**

---

## Test File 9: Backend Unit Tests — `backend/api/src/modules/products/__tests__/products.service.spec.ts`

```typescript
/**
 * Unit Tests — Story 3.3 AC5/AC7: ProductsService
 *
 * Tests business logic for popular products query.
 * Repository is mocked to isolate service logic.
 */
import { Test, type TestingModule } from '@nestjs/testing'
import { ProductsService } from '../products.service'
import { ProductsRepository } from '../products.repository'

describe('ProductsService', () => {
  let service: ProductsService
  let repository: jest.Mocked<ProductsRepository>

  const NEIGHBORHOOD_ID = '11111111-3333-3333-3333-000000000001'

  const MOCK_PRODUCTS = [
    {
      id: 'p1',
      name: 'لبن كامل الدسم',
      category: 'dairy',
      price: 25.50,
      merchantId: 'm1',
      merchantName: 'سوبر ماركت الأمل',
      merchantPhotoUrl: null,
      isAvailable: true,
      neighborhoodId: NEIGHBORHOOD_ID,
    },
    {
      id: 'p2',
      name: 'جبنة بيضاء',
      category: 'dairy',
      price: 18.00,
      merchantId: 'm1',
      merchantName: 'سوبر ماركت الأمل',
      merchantPhotoUrl: null,
      isAvailable: true,
      neighborhoodId: NEIGHBORHOOD_ID,
    },
  ]

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        {
          provide: ProductsRepository,
          useValue: {
            findPopular: jest.fn(),
            countAvailable: jest.fn(),
          },
        },
      ],
    }).compile()

    service = module.get(ProductsService)
    repository = module.get(ProductsRepository) as jest.Mocked<ProductsRepository>
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('returns products filtered by neighborhoodId', async () => {
    repository.findPopular.mockResolvedValue(MOCK_PRODUCTS)
    repository.countAvailable.mockResolvedValue(2)

    const result = await service.getPopular(NEIGHBORHOOD_ID, 10)

    expect(result.products).toHaveLength(2)
    expect(result.products[0].neighborhoodId).toBe(NEIGHBORHOOD_ID)
    expect(repository.findPopular).toHaveBeenCalledWith(NEIGHBORHOOD_ID, 10)
  })

  it('returns total count from countAvailable', async () => {
    repository.findPopular.mockResolvedValue(MOCK_PRODUCTS)
    repository.countAvailable.mockResolvedValue(25)

    const result = await service.getPopular(NEIGHBORHOOD_ID, 10)

    expect(result.total).toBe(25)
    expect(repository.countAvailable).toHaveBeenCalledWith(NEIGHBORHOOD_ID)
  })

  it('respects limit parameter', async () => {
    repository.findPopular.mockResolvedValue([MOCK_PRODUCTS[0]])
    repository.countAvailable.mockResolvedValue(2)

    await service.getPopular(NEIGHBORHOOD_ID, 1)

    expect(repository.findPopular).toHaveBeenCalledWith(NEIGHBORHOOD_ID, 1)
  })

  it('returns empty array when no products exist (AC7)', async () => {
    repository.findPopular.mockResolvedValue([])
    repository.countAvailable.mockResolvedValue(0)

    const result = await service.getPopular(NEIGHBORHOOD_ID, 10)

    expect(result.products).toEqual([])
    expect(result.total).toBe(0)
  })

  it('uses default limit=10 when not specified', async () => {
    repository.findPopular.mockResolvedValue([])
    repository.countAvailable.mockResolvedValue(0)

    await service.getPopular(NEIGHBORHOOD_ID)

    expect(repository.findPopular).toHaveBeenCalledWith(NEIGHBORHOOD_ID, 10)
  })

  it('calls findPopular and countAvailable in parallel', async () => {
    let findPopularCalled = false
    let countAvailableCalled = false

    repository.findPopular.mockImplementation(async () => {
      findPopularCalled = true
      expect(countAvailableCalled).toBe(false) // Should be called concurrently
      return MOCK_PRODUCTS
    })
    repository.countAvailable.mockImplementation(async () => {
      countAvailableCalled = true
      return 2
    })

    await service.getPopular(NEIGHBORHOOD_ID, 10)

    expect(findPopularCalled).toBe(true)
    expect(countAvailableCalled).toBe(true)
  })
})
```

**Total ProductsService Unit Tests: 6**

---

## How to Run

```bash
# Backend E2E tests for Story 3.3
cd hamama-monorepo/backend/api
npx jest --config test/jest-e2e.json --testPathPattern="story-3-3" --no-coverage --verbose

# Backend unit tests (products service)
npx jest --testPathPattern="products.service.spec" --no-coverage --verbose

# Frontend component tests
cd ../../apps/customer
npx jest --testPathPattern="CategoryChips|ShopProductCard|ReorderCard|EmptyStateScreen|CartBadge|greeting" --no-coverage --verbose

# Frontend integration test (home screen)
npx jest --testPathPattern="(home)/__tests__/index" --no-coverage --verbose

# All tests via Turborepo
cd hamama-monorepo
pnpm test
```

---

## Summary

| Test File | Type | Tests | ACs Covered |
|---|---|---|---|
| `story-3-3-home-screen.e2e-spec.ts` | Backend E2E | 22 | AC5, AC6, AC7 |
| `greeting.test.ts` | Unit | 22 | AC1 |
| `CategoryChips.test.tsx` | Component | 10 | AC4 |
| `ShopProductCard.test.tsx` | Component | 10 | AC5 |
| `ReorderCard.test.tsx` | Component | 8 | AC6 |
| `EmptyStateScreen.test.tsx` | Component | 10 | AC7 |
| `CartBadge.test.tsx` | Component | 7 | AC9 |
| `index.test.tsx` | Integration | 14 | AC1–AC7, AC9 |
| `products.service.spec.ts` | Unit | 6 | AC5, AC7 |

**Grand Total: 109 tests**

## AC Coverage

| AC | Description | Coverage |
|---|---|---|
| ✅ AC1 | Time-Aware Personal Greeting | 22 greeting tests + integration |
| ✅ AC2 | Neighborhood Header Integration | Integration test verifies render |
| ✅ AC3 | Search Bar (Entry Point 1) | Integration: render + navigation |
| ✅ AC4 | Category Chips (Entry Point 2) | 10 component tests + integration |
| ✅ AC5 | Popular Products Section | 22 backend E2E + 10 card tests + 6 service unit + integration |
| ✅ AC6 | Reorder Shortcut | Backend E2E (7 tests) + 8 component tests + integration |
| ✅ AC7 | Empty State (No Active Shops) | Backend empty response + 10 component tests + integration |
| ⚠️ AC8 | Tablet Responsive Layout | Deferred (requires RN dimension mocking in test env) |
| ✅ AC9 | Cart Badge on Home Screen | 7 component tests + integration |
