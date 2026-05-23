/**
 * E2E / Integration Tests — Story 1.2: PostgreSQL Database Schema with Multi-Tenancy
 *
 * PREREQS: Docker running with postgis/postgis:16-3.4-alpine image.
 *          Run: docker compose up -d postgres
 *          Then: npx prisma migrate deploy
 *
 * These tests connect to a real PostgreSQL instance and validate:
 *   - AC1: Core table schema (columns, types, constraints)
 *   - AC2: Multi-tenancy enforcement (neighborhood_id NOT NULL, FKs, indexes, CHECK constraint)
 *   - AC3: Product catalog indexes
 *   - AC4: Prisma ORM generates correct queries + seed script runs
 */

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient({
  datasourceUrl: process.env['DATABASE_URL'],
})

// Fixed test IDs (safe to clean up after tests)
const TEST_NEIGHBORHOOD_ID = 'ffffffff-0000-0000-0000-000000000001'
const TEST_USER_ID = 'ffffffff-0000-0000-0000-000000000002'
const TEST_MERCHANT_ID = 'ffffffff-0000-0000-0000-000000000003'
const TEST_DRIVER_ID = 'ffffffff-0000-0000-0000-000000000004'
const TEST_PRODUCT_ID = 'ffffffff-0000-0000-0000-000000000005'

beforeAll(async () => {
  await prisma.$connect()
})

afterAll(async () => {
  // Cleanup test data in FK-safe order
  await prisma.$executeRawUnsafe(
    `DELETE FROM order_status_history WHERE changed_by = $1::uuid`,
    TEST_USER_ID,
  )
  await prisma.product.deleteMany({ where: { id: { in: [TEST_PRODUCT_ID] } } })
  await prisma.merchant.deleteMany({ where: { id: TEST_MERCHANT_ID } })
  await prisma.driver.deleteMany({ where: { id: TEST_DRIVER_ID } })
  await prisma.user.deleteMany({ where: { id: { in: [TEST_USER_ID] } } })
  await prisma.neighborhood.deleteMany({ where: { id: TEST_NEIGHBORHOOD_ID } })
  await prisma.$disconnect()
})

// ─────────────────────────────────────────────────────────────────
// AC1 — Core Tables
// ─────────────────────────────────────────────────────────────────

describe('AC1 — Core Tables', () => {
  it('should create a neighborhood with all required columns', async () => {
    const neighborhood = await prisma.neighborhood.create({
      data: {
        id: TEST_NEIGHBORHOOD_ID,
        name: 'حي الاختبار',
        launchStatus: 'active',
      },
    })
    expect(neighborhood.id).toBe(TEST_NEIGHBORHOOD_ID)
    expect(neighborhood.name).toBe('حي الاختبار')
    expect(neighborhood.launchStatus).toBe('active')
    expect(neighborhood.createdAt).toBeInstanceOf(Date)
  })

  it('should create a user with all required columns', async () => {
    const user = await prisma.user.create({
      data: {
        id: TEST_USER_ID,
        phone: '+201999999999',
        role: 'customer',
        neighborhoodId: TEST_NEIGHBORHOOD_ID,
      },
    })
    expect(user.id).toBe(TEST_USER_ID)
    expect(user.phone).toBe('+201999999999')
    expect(user.role).toBe('customer')
    expect(user.neighborhoodId).toBe(TEST_NEIGHBORHOOD_ID)
    expect(user.createdAt).toBeInstanceOf(Date)
  })

  it('should create a merchant with all required columns', async () => {
    const merchant = await prisma.merchant.create({
      data: {
        id: TEST_MERCHANT_ID,
        userId: TEST_USER_ID,
        name: 'متجر E2E',
        isActive: false,
        neighborhoodId: TEST_NEIGHBORHOOD_ID,
      },
    })
    expect(merchant.id).toBe(TEST_MERCHANT_ID)
    expect(merchant.name).toBe('متجر E2E')
    expect(merchant.isActive).toBe(false)
    expect(merchant.neighborhoodId).toBe(TEST_NEIGHBORHOOD_ID)
  })

  it('should create a driver with all required columns', async () => {
    // Create a separate user for driver (phone must be unique)
    const driverUser = await prisma.user.create({
      data: {
        id: 'ffffffff-0000-0000-0000-000000000099',
        phone: '+201888888888',
        role: 'driver',
        neighborhoodId: TEST_NEIGHBORHOOD_ID,
      },
    })
    const driver = await prisma.driver.create({
      data: {
        id: TEST_DRIVER_ID,
        userId: driverUser.id,
        isVerified: false,
        neighborhoodId: TEST_NEIGHBORHOOD_ID,
      },
    })
    expect(driver.id).toBe(TEST_DRIVER_ID)
    expect(driver.isVerified).toBe(false)
    expect(driver.neighborhoodId).toBe(TEST_NEIGHBORHOOD_ID)
    expect(driver.nationalIdUrl).toBeNull()
    expect(driver.selfieUrl).toBeNull()
  })

  it('should create an order with all required columns', async () => {
    const order = await prisma.order.create({
      data: {
        customerId: TEST_USER_ID,
        neighborhoodId: TEST_NEIGHBORHOOD_ID,
        paymentMethod: 'cash',
        totalAmount: 150.0,
      },
    })
    expect(order.status).toBe('pending')
    expect(order.customerId).toBe(TEST_USER_ID)
    expect(order.neighborhoodId).toBe(TEST_NEIGHBORHOOD_ID)
    expect(order.driverId).toBeNull()
    expect(order.createdAt).toBeInstanceOf(Date)
    expect(order.updatedAt).toBeInstanceOf(Date)

    // Create status history entry (from_status = null → pending = initial)
    const history = await prisma.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: null,
        toStatus: 'pending',
        changedBy: TEST_USER_ID,
      },
    })
    expect(history.fromStatus).toBeNull()
    expect(history.toStatus).toBe('pending')

    // Cleanup
    await prisma.orderStatusHistory.deleteMany({ where: { orderId: order.id } })
    await prisma.order.delete({ where: { id: order.id } })
  })
})

// ─────────────────────────────────────────────────────────────────
// AC2 — Multi-Tenancy Enforcement
// ─────────────────────────────────────────────────────────────────

describe('AC2 — Multi-Tenancy Enforcement', () => {
  it('should enforce neighborhood_id NOT NULL on users table', async () => {
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO users (id, phone, role, neighborhood_id)
         VALUES (gen_random_uuid(), '+201777777777', 'customer', NULL)`,
      ),
    ).rejects.toThrow()
  })

  it('should enforce neighborhood_id NOT NULL on orders table', async () => {
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO orders (customer_id, neighborhood_id, payment_method, total_amount)
         VALUES ($1::uuid, NULL, 'cash', 100.00)`,
        TEST_USER_ID,
      ),
    ).rejects.toThrow()
  })

  it('should enforce neighborhood_id FK on users (invalid neighborhood)', async () => {
    await expect(
      prisma.user.create({
        data: {
          phone: '+201666666666',
          role: 'customer',
          neighborhoodId: '00000000-dead-beef-0000-000000000000',
        },
      }),
    ).rejects.toThrow()
  })

  it('should enforce unique phone constraint on users', async () => {
    await expect(
      prisma.user.create({
        data: {
          phone: '+201999999999', // Same as TEST_USER_ID phone
          role: 'customer',
          neighborhoodId: TEST_NEIGHBORHOOD_ID,
        },
      }),
    ).rejects.toThrow()
  })

  it('should reject invalid order_status transitions in history via CHECK constraint', async () => {
    const order = await prisma.order.create({
      data: {
        customerId: TEST_USER_ID,
        neighborhoodId: TEST_NEIGHBORHOOD_ID,
        paymentMethod: 'cash',
        totalAmount: 200.0,
      },
    })

    // Valid: pending → accepted
    await prisma.orderStatusHistory.create({
      data: { orderId: order.id, fromStatus: null, toStatus: 'pending', changedBy: TEST_USER_ID },
    })

    // Valid: pending → accepted
    await prisma.orderStatusHistory.create({
      data: { orderId: order.id, fromStatus: 'pending', toStatus: 'accepted', changedBy: TEST_USER_ID },
    })

    // Invalid: accepted → delivered (skips preparing/ready/picked_up)
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by)
         VALUES ($1::uuid, 'accepted', 'delivered', $2::uuid)`,
        order.id,
        TEST_USER_ID,
      ),
    ).rejects.toThrow()

    // Cleanup
    await prisma.orderStatusHistory.deleteMany({ where: { orderId: order.id } })
    await prisma.order.delete({ where: { id: order.id } })
  })

  it('should reject transitions FROM terminal states (delivered)', async () => {
    const order = await prisma.order.create({
      data: {
        customerId: TEST_USER_ID,
        neighborhoodId: TEST_NEIGHBORHOOD_ID,
        paymentMethod: 'cash',
        totalAmount: 100.0,
      },
    })

    // Log full lifecycle to delivered
    await prisma.$executeRawUnsafe(
      `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by)
       VALUES 
         ($1::uuid, NULL, 'pending', $2::uuid),
         ($1::uuid, 'pending', 'accepted', $2::uuid),
         ($1::uuid, 'accepted', 'preparing', $2::uuid),
         ($1::uuid, 'preparing', 'ready', $2::uuid),
         ($1::uuid, 'ready', 'picked_up', $2::uuid),
         ($1::uuid, 'picked_up', 'delivered', $2::uuid)`,
      order.id,
      TEST_USER_ID,
    )

    // Terminal: delivered → cancelled must fail
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO order_status_history (order_id, from_status, to_status, changed_by)
         VALUES ($1::uuid, 'delivered', 'cancelled', $2::uuid)`,
        order.id,
        TEST_USER_ID,
      ),
    ).rejects.toThrow()

    // Cleanup
    await prisma.orderStatusHistory.deleteMany({ where: { orderId: order.id } })
    await prisma.order.delete({ where: { id: order.id } })
  })

  it('should have required indexes for neighborhood and status queries', async () => {
    const indexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname FROM pg_indexes
      WHERE tablename IN ('orders', 'merchants', 'products', 'order_items', 'order_status_history')
      AND indexname IN (
        'idx_orders_neighborhood_id',
        'idx_orders_status',
        'idx_merchants_neighborhood_id',
        'idx_products_neighborhood_id',
        'idx_products_category',
        'idx_products_is_available',
        'idx_order_items_order_id',
        'idx_order_items_neighborhood_id',
        'idx_order_status_history_order_id'
      )
      ORDER BY indexname
    `
    const indexNames = indexes.map((r) => r.indexname)
    expect(indexNames).toContain('idx_orders_neighborhood_id')
    expect(indexNames).toContain('idx_orders_status')
    expect(indexNames).toContain('idx_merchants_neighborhood_id')
  })
})

// ─────────────────────────────────────────────────────────────────
// AC3 — Product Catalog Indexes
// ─────────────────────────────────────────────────────────────────

describe('AC3 — Product Catalog Indexes', () => {
  it('should create a product with all required fields', async () => {
    const product = await prisma.product.create({
      data: {
        id: TEST_PRODUCT_ID,
        merchantId: TEST_MERCHANT_ID,
        name: 'تفاح طازج',
        category: 'فواكه',
        price: 25.5,
        isAvailable: true,
        neighborhoodId: TEST_NEIGHBORHOOD_ID,
      },
    })
    expect(product.category).toBe('فواكه')
    expect(product.isAvailable).toBe(true)
    expect(product.neighborhoodId).toBe(TEST_NEIGHBORHOOD_ID)
    expect(product.updatedAt).toBeInstanceOf(Date)
  })

  it('should have products neighborhood, category, and availability indexes', async () => {
    const indexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname FROM pg_indexes
      WHERE tablename = 'products'
      AND indexname IN (
        'idx_products_neighborhood_id',
        'idx_products_category',
        'idx_products_is_available'
      )
      ORDER BY indexname
    `
    const indexNames = indexes.map((r) => r.indexname)
    expect(indexNames).toContain('idx_products_neighborhood_id')
    expect(indexNames).toContain('idx_products_category')
    expect(indexNames).toContain('idx_products_is_available')
  })

  it('should enforce neighborhood_id NOT NULL on products', async () => {
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO products (merchant_id, name, category, price, neighborhood_id)
         VALUES ($1::uuid, 'Test', 'Test', 10.00, NULL)`,
        TEST_MERCHANT_ID,
      ),
    ).rejects.toThrow()
  })
})

// ─────────────────────────────────────────────────────────────────
// AC4 — Prisma ORM
// ─────────────────────────────────────────────────────────────────

describe('AC4 — Prisma ORM Integration', () => {
  it('Prisma client should query neighborhoods correctly', async () => {
    const neighborhoods = await prisma.neighborhood.findMany({
      where: { id: TEST_NEIGHBORHOOD_ID },
    })
    expect(neighborhoods).toHaveLength(1)
    expect(neighborhoods[0].name).toBe('حي الاختبار')
  })

  it('should support include/join across relations (User → Neighborhood)', async () => {
    const user = await prisma.user.findUnique({
      where: { id: TEST_USER_ID },
      include: { neighborhood: true },
    })
    expect(user).not.toBeNull()
    expect(user!.neighborhood.name).toBe('حي الاختبار')
  })

  it('should support filtering by neighborhood_id (multi-tenancy query pattern)', async () => {
    const users = await prisma.user.findMany({
      where: { neighborhoodId: TEST_NEIGHBORHOOD_ID },
    })
    expect(users.length).toBeGreaterThan(0)
    users.forEach((u) => {
      expect(u.neighborhoodId).toBe(TEST_NEIGHBORHOOD_ID)
    })
  })

  it('should support full Prisma transaction', async () => {
    const result = await prisma.$transaction(async (tx) => {
      const hood = await tx.neighborhood.findUnique({
        where: { id: TEST_NEIGHBORHOOD_ID },
      })
      const merchantCount = await tx.merchant.count({
        where: { neighborhoodId: TEST_NEIGHBORHOOD_ID },
      })
      return { hood, merchantCount }
    })
    expect(result.hood).not.toBeNull()
    expect(result.merchantCount).toBeGreaterThanOrEqual(1)
  })

  it('PostGIS gps_location column should exist on merchants table', async () => {
    const columns = await prisma.$queryRaw<Array<{ column_name: string; udt_name: string }>>`
      SELECT column_name, udt_name
      FROM information_schema.columns
      WHERE table_name = 'merchants' AND column_name = 'gps_location'
    `
    expect(columns).toHaveLength(1)
    expect(columns[0].column_name).toBe('gps_location')
    // PostGIS geometry type appears as 'geometry' in information_schema
    expect(columns[0].udt_name).toBe('geometry')
  })
})
