/**
 * Prisma Seed Script — Hamama Platform
 * Story 1.2: PostgreSQL Database Schema with Multi-Tenancy
 *
 * Seeds:
 *  - 1 test neighborhood: "حي المهندسين" (active)
 *  - 1 test user (merchant role)
 *  - 1 test merchant: "متجر الاختبار"
 */

import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// Fixed UUIDs for deterministic seeding (safe to re-seed idempotently)
const LEGACY_SEED_NEIGHBORHOOD_ID = '00000000-0000-0000-0000-000000000001'
const LEGACY_RECIPE_IDS = [
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000002',
  '10000000-0000-0000-0000-000000000003',
  '10000000-0000-0000-0000-000000000004',
  '10000000-0000-0000-0000-000000000005',
  '10000000-0000-0000-0000-000000000006',
]

const SEED_CITY_ID = '00000000-0000-4000-8000-000000000000'
const SEED_NEIGHBORHOOD_ID = '00000000-0000-4000-8000-000000000001'
const SEED_USER_ID = '00000000-0000-4000-8000-000000000002'
const SEED_MERCHANT_ID = '00000000-0000-4000-8000-000000000003'
const SEED_DRIVER_USER_ID = '00000000-0000-4000-8000-000000000004'
const SEED_DRIVER_ID = '00000000-0000-4000-8000-000000000005'
const SEED_ADMIN_USER_ID = '00000000-0000-4000-8000-000000000999'

async function main(): Promise<void> {
  console.log('🌱 Starting database seed...')

  // ── City (Story 12.8) ────────────────────────────────────────────
  const city = await prisma.city.upsert({
    where: { id: SEED_CITY_ID },
    update: {
      nameAr: 'القاهرة',
      nameEn: 'Cairo',
      launchStatus: 'live',
      governorate: 'القاهرة',
    },
    create: {
      id: SEED_CITY_ID,
      nameAr: 'القاهرة',
      nameEn: 'Cairo',
      launchStatus: 'live',
      governorate: 'القاهرة',
    },
  })
  console.log(`✅ City: "${city.nameAr}" (${city.id})`)

  // ── Neighborhood ────────────────────────────────────────────────
  const neighborhood = await prisma.neighborhood.upsert({
    where: { id: SEED_NEIGHBORHOOD_ID },
    update: {
      name: 'حي المهندسين',
      displayNameAr: 'حي المهندسين',
      centerLat: 30.0444,
      centerLng: 31.2357,
      neighborhoodId: SEED_NEIGHBORHOOD_ID,
      isActive: true,
      launchStatus: 'active',
      cityId: SEED_CITY_ID,
    },
    create: {
      id: SEED_NEIGHBORHOOD_ID,
      name: 'حي المهندسين',
      displayNameAr: 'حي المهندسين',
      centerLat: 30.0444,
      centerLng: 31.2357,
      neighborhoodId: SEED_NEIGHBORHOOD_ID,
      launchStatus: 'active',
      cityId: SEED_CITY_ID,
    },
  })
  console.log(`✅ Neighborhood: "${neighborhood.name}" (${neighborhood.id})`)

  await prisma.user.updateMany({
    where: { neighborhoodId: LEGACY_SEED_NEIGHBORHOOD_ID },
    data: { neighborhoodId: SEED_NEIGHBORHOOD_ID },
  })
  await prisma.merchant.updateMany({
    where: { neighborhoodId: LEGACY_SEED_NEIGHBORHOOD_ID },
    data: { neighborhoodId: SEED_NEIGHBORHOOD_ID },
  })
  await prisma.neighborhood.updateMany({
    where: { id: LEGACY_SEED_NEIGHBORHOOD_ID },
    data: { isActive: false, launchStatus: 'retired' },
  })

  // ── User (merchant role) ────────────────────────────────────────
  const user = await prisma.user.upsert({
    where: { id: SEED_USER_ID },
    update: {
      role: 'merchant',
      neighborhoodId: SEED_NEIGHBORHOOD_ID,
      consentVersion: 'v1',
      consentGivenAt: new Date(),
    },
    create: {
      id: SEED_USER_ID,
      phone: '+201000000901',
      role: 'merchant',
      neighborhoodId: SEED_NEIGHBORHOOD_ID,
      consentVersion: 'v1',
      consentGivenAt: new Date(),
    },
  })
  console.log(`✅ User: phone=${user.phone}, role=${user.role}`)

  const driverUser = await prisma.user.upsert({
    where: { id: SEED_DRIVER_USER_ID },
    update: {
      role: 'driver',
      neighborhoodId: SEED_NEIGHBORHOOD_ID,
      consentVersion: 'v1',
      consentGivenAt: new Date(),
    },
    create: {
      id: SEED_DRIVER_USER_ID,
      phone: '+201000000902',
      role: 'driver',
      neighborhoodId: SEED_NEIGHBORHOOD_ID,
      consentVersion: 'v1',
      consentGivenAt: new Date(),
    },
  })
  console.log(`✅ Driver User: phone=${driverUser.phone}, role=${driverUser.role}`)

  const adminUser = await prisma.user.upsert({
    where: { id: SEED_ADMIN_USER_ID },
    update: {
      role: 'admin',
      neighborhoodId: SEED_NEIGHBORHOOD_ID,
      consentVersion: 'v1',
      consentGivenAt: new Date(),
    },
    create: {
      id: SEED_ADMIN_USER_ID,
      phone: '+201000000999',
      role: 'admin',
      neighborhoodId: SEED_NEIGHBORHOOD_ID,
      consentVersion: 'v1',
      consentGivenAt: new Date(),
    },
  })
  console.log(`✅ Admin User: phone=${adminUser.phone}, role=${adminUser.role}`)

  // ── Merchant ────────────────────────────────────────────────────
  const merchant = await prisma.merchant.upsert({
    where: { id: SEED_MERCHANT_ID },
    update: {
      userId: SEED_USER_ID,
      name: 'متجر الاختبار',
      isActive: true,
      neighborhoodId: SEED_NEIGHBORHOOD_ID,
    },
    create: {
      id: SEED_MERCHANT_ID,
      userId: SEED_USER_ID,
      name: 'متجر الاختبار',
      isActive: true,
      neighborhoodId: SEED_NEIGHBORHOOD_ID,
      // gps_location set via raw SQL for PostGIS — skipped in seed
    },
  })
  console.log(`✅ Merchant: "${merchant.name}" (active=${merchant.isActive})`)

  const driver = await prisma.driver.upsert({
    where: { id: SEED_DRIVER_ID },
    update: {
      userId: SEED_DRIVER_USER_ID,
      isVerified: true,
      neighborhoodId: SEED_NEIGHBORHOOD_ID,
      vodafoneCashPhone: '01000000902',
      firstName: 'سائق الاختبار',
      vehicleDescription: 'موتوسيكل حمامة',
    },
    create: {
      id: SEED_DRIVER_ID,
      userId: SEED_DRIVER_USER_ID,
      isVerified: true,
      neighborhoodId: SEED_NEIGHBORHOOD_ID,
      vodafoneCashPhone: '01000000902',
      firstName: 'سائق الاختبار',
      vehicleDescription: 'موتوسيكل حمامة',
    },
  })
  console.log(`✅ Driver: "${driver.firstName}" (verified=${driver.isVerified})`)

  const PRODUCTS: Array<{ id: string; name: string; category: string; price: string }> = [
    { id: '30000000-0000-4000-8000-000000000001', name: 'لبن كامل الدسم', category: 'dairy', price: '35.00' },
    { id: '30000000-0000-4000-8000-000000000002', name: 'جبنة بيضاء', category: 'dairy', price: '42.00' },
    { id: '30000000-0000-4000-8000-000000000003', name: 'أرز مصري', category: 'grocery', price: '30.00' },
    { id: '30000000-0000-4000-8000-000000000004', name: 'مكرونة', category: 'grocery', price: '18.00' },
    { id: '30000000-0000-4000-8000-000000000005', name: 'طماطم', category: 'produce', price: '20.00' },
    { id: '30000000-0000-4000-8000-000000000006', name: 'بصل', category: 'produce', price: '16.00' },
    { id: '30000000-0000-4000-8000-000000000007', name: 'مسكن ألم', category: 'pharmacy', price: '25.00' },
    { id: '30000000-0000-4000-8000-000000000008', name: 'وجبة كشري', category: 'meals', price: '45.00' },
  ]

  for (const product of PRODUCTS) {
    const upserted = await prisma.product.upsert({
      where: { id: product.id },
      update: {
        name: product.name,
        category: product.category,
        price: product.price,
        isAvailable: true,
        merchantId: SEED_MERCHANT_ID,
        neighborhoodId: SEED_NEIGHBORHOOD_ID,
      },
      create: {
        id: product.id,
        merchantId: SEED_MERCHANT_ID,
        name: product.name,
        category: product.category,
        price: product.price,
        isAvailable: true,
        neighborhoodId: SEED_NEIGHBORHOOD_ID,
      },
    })
    console.log(`✅ Product: "${upserted.name}" (${upserted.category})`)
  }

  // ── Recipes — Story 12.2 ─────────────────────────────────────────
  // Global recipes (neighborhoodId = null): apply to all launched neighborhoods.

  await prisma.recipe.updateMany({
    where: { id: { in: LEGACY_RECIPE_IDS } },
    data: { isActive: false },
  })

  const RECIPES: Array<{
    id: string
    titleAr: string
    servings: number
    prepTimeMinutes: number
    ingredients: Array<{ id: string; nameAr: string; quantityLabelAr: string; isOptional: boolean }>
  }> = [
    {
      id: '10000000-0000-4000-8000-000000000001',
      titleAr: 'كشري',
      servings: 4,
      prepTimeMinutes: 40,
      ingredients: [
        { id: '20000000-0000-4000-8000-000000000001', nameAr: 'عدس', quantityLabelAr: 'كوباية', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000002', nameAr: 'أرز', quantityLabelAr: 'كوباية', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000003', nameAr: 'مكرونة', quantityLabelAr: '٢٠٠ جرام', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000004', nameAr: 'بصل', quantityLabelAr: '٢ حبة', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000005', nameAr: 'طماطم', quantityLabelAr: '٣ حبات', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000006', nameAr: 'خل', quantityLabelAr: 'ملعقة كبيرة', isOptional: true },
      ],
    },
    {
      id: '10000000-0000-4000-8000-000000000002',
      titleAr: 'ملوخية بالأرانب',
      servings: 4,
      prepTimeMinutes: 60,
      ingredients: [
        { id: '20000000-0000-4000-8000-000000000011', nameAr: 'ملوخية مجمدة', quantityLabelAr: 'كيلو', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000012', nameAr: 'أرز', quantityLabelAr: 'كوبايتين', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000013', nameAr: 'ثوم', quantityLabelAr: 'رأس', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000014', nameAr: 'كسبرة', quantityLabelAr: 'ربطة', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000015', nameAr: 'ليمون', quantityLabelAr: '٢ حبة', isOptional: true },
      ],
    },
    {
      id: '10000000-0000-4000-8000-000000000003',
      titleAr: 'فتة',
      servings: 4,
      prepTimeMinutes: 30,
      ingredients: [
        { id: '20000000-0000-4000-8000-000000000021', nameAr: 'عيش بلدي', quantityLabelAr: 'رغيفين', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000022', nameAr: 'أرز', quantityLabelAr: 'كوباية', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000023', nameAr: 'لحمة مفرومة', quantityLabelAr: '٥٠٠ جرام', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000024', nameAr: 'طماطم', quantityLabelAr: '٢ حبة', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000025', nameAr: 'خل', quantityLabelAr: 'ملعقة كبيرة', isOptional: true },
      ],
    },
    {
      id: '10000000-0000-4000-8000-000000000004',
      titleAr: 'محشي كوسة',
      servings: 4,
      prepTimeMinutes: 75,
      ingredients: [
        { id: '20000000-0000-4000-8000-000000000031', nameAr: 'كوسة', quantityLabelAr: 'كيلو', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000032', nameAr: 'أرز', quantityLabelAr: 'كوباية', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000033', nameAr: 'لحمة مفرومة', quantityLabelAr: '٢٥٠ جرام', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000034', nameAr: 'طماطم', quantityLabelAr: '٤ حبات', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000035', nameAr: 'بصل', quantityLabelAr: 'حبة', isOptional: false },
      ],
    },
    {
      id: '10000000-0000-4000-8000-000000000005',
      titleAr: 'بيض بالطماطم',
      servings: 2,
      prepTimeMinutes: 15,
      ingredients: [
        { id: '20000000-0000-4000-8000-000000000041', nameAr: 'بيض', quantityLabelAr: '٤ حبات', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000042', nameAr: 'طماطم', quantityLabelAr: '٣ حبات', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000043', nameAr: 'بصل', quantityLabelAr: 'حبة', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000044', nameAr: 'زيت', quantityLabelAr: 'ملعقتين', isOptional: false },
      ],
    },
    {
      id: '10000000-0000-4000-8000-000000000006',
      titleAr: 'مسقعة',
      servings: 4,
      prepTimeMinutes: 50,
      ingredients: [
        { id: '20000000-0000-4000-8000-000000000051', nameAr: 'باذنجان', quantityLabelAr: 'كيلو', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000052', nameAr: 'لحمة مفرومة', quantityLabelAr: '٢٥٠ جرام', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000053', nameAr: 'طماطم', quantityLabelAr: '٣ حبات', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000054', nameAr: 'بصل', quantityLabelAr: '٢ حبة', isOptional: false },
        { id: '20000000-0000-4000-8000-000000000055', nameAr: 'ثوم', quantityLabelAr: '٣ فصوص', isOptional: true },
      ],
    },
  ]

  for (const recipe of RECIPES) {
    const upserted = await prisma.recipe.upsert({
      where: { id: recipe.id },
      update: {},
      create: {
        id: recipe.id,
        titleAr: recipe.titleAr,
        servings: recipe.servings,
        prepTimeMinutes: recipe.prepTimeMinutes,
        isActive: true,
        // neighborhoodId = null → global
      },
    })
    console.log(`✅ Recipe: "${upserted.titleAr}"`)

    for (const ingredient of recipe.ingredients) {
      await prisma.recipeIngredient.upsert({
        where: { id: ingredient.id },
        update: {},
        create: {
          id: ingredient.id,
          recipeId: recipe.id,
          nameAr: ingredient.nameAr,
          quantityLabelAr: ingredient.quantityLabelAr,
          isOptional: ingredient.isOptional,
        },
      })
    }
  }

  console.log('✅ Seed completed successfully.')
}

main()
  .catch((error: unknown) => {
    console.error('❌ Seed failed:', error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
