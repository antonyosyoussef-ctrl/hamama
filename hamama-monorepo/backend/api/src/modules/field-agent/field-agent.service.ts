import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { EncryptionService } from '../../common/encryption.service'
import type { OnboardMerchantDto } from './dto/onboard-merchant.dto'

// Prisma unique constraint violation error code
const PRISMA_UNIQUE_VIOLATION = 'P2002'

export interface OnboardingResult {
  merchantId: string
  userId: string
  productsCreated: number
}

/**
 * FieldAgentService — Story 5.1: Field Agent Merchant Onboarding Flow
 *
 * Handles the complete merchant onboarding session initiated by a field agent:
 *  - Creates merchant User record
 *  - Creates Merchant profile with PostGIS GPS location
 *  - Seeds initial product catalog (all available by default)
 *
 * All DB operations are executed in a single Prisma transaction.
 */
@Injectable()
export class FieldAgentService {
  private readonly logger = new Logger(FieldAgentService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  /**
   * onboardMerchant — AC2, AC3, AC7
   *
   * Atomically creates: User (role=merchant) → Merchant → Products.
   * Throws ConflictException if the phone number is already registered.
   */
  async onboardMerchant(
    agentUserId: string,
    dto: OnboardMerchantDto,
  ): Promise<OnboardingResult> {
    // AC3 (Story 9.6) — Zone enforcement: agent must be assigned to the target neighborhood
    const zoneAssignment = await this.prisma.fieldAgentNeighborhood.findUnique({
      where: {
        field_agent_neighborhoods_agent_neighborhood_uq: {
          agentId: agentUserId,
          neighborhoodId: dto.neighborhoodId,
        },
      },
      select: { id: true },
    })

    if (!zoneAssignment) {
      throw new ForbiddenException({
        message: 'هذه المنطقة مش في نطاق عملك',
        code: 'ZONE_NOT_ALLOWED',
      })
    }

    // AC3 — Phone uniqueness check (fast-fail before transaction)
    // Story 15-2: use phoneHash — phone column is encrypted
    const existingUser = await this.prisma.user.findUnique({
      where: { phoneHash: this.encryption.hmac(dto.phone.trim().toLowerCase()) },
      select: { id: true },
    })

    if (existingUser) {
      throw new ConflictException({
        message: 'رقم التليفون موجود بالفعل',
        code: 'PHONE_ALREADY_EXISTS',
      })
    }

    // AC2 — Atomic create: User + Merchant + Products
    let merchantId = ''
    let userId = ''
    let productsCreated = 0

    try {
    await this.prisma.$transaction(async (tx) => {
      // 1. Create merchant User
      const user = await tx.user.create({
        data: {
          phone: dto.phone,
          role: 'merchant',
          neighborhoodId: dto.neighborhoodId,
        },
        select: { id: true },
      })
      userId = user.id

      // 2. Create Merchant profile with PostGIS GPS via raw SQL
      // ST_SetSRID(ST_MakePoint(lng, lat), 4326) — WGS84 geometry point
      const merchantResult = await tx.$queryRaw<[{ id: string }]>`
        INSERT INTO merchants (user_id, name, gps_location, is_active, neighborhood_id, field_agent_id, created_at)
        VALUES (
          ${user.id}::uuid,
          ${dto.shopName},
          ST_SetSRID(ST_MakePoint(${dto.lng}, ${dto.lat}), 4326),
          false,
          ${dto.neighborhoodId}::uuid,
          ${agentUserId}::uuid,
          NOW()
        )
        RETURNING id::text
      `
      merchantId = merchantResult[0].id

      // 3. Create all products — default is_available=true (AC7)
      const productInserts = dto.products.map((p) =>
        tx.product.create({
          data: {
            merchantId,
            name: p.name,
            category: p.category,
            price: p.price,
            isAvailable: true,
            neighborhoodId: dto.neighborhoodId,
          },
          select: { id: true },
        }),
      )
      const createdProducts = await Promise.all(productInserts)
      productsCreated = createdProducts.length
    })
    } catch (err) {
      // Re-throw our own ConflictException (e.g. thrown from inside tx on race)
      if (err instanceof ConflictException) throw err
      // Handle Prisma unique constraint violation caused by concurrent requests (race condition)
      const prismaErr = err as { code?: string }
      if (prismaErr?.code === PRISMA_UNIQUE_VIOLATION) {
        throw new ConflictException({
          message: 'رقم التليفون موجود بالفعل',
          code: 'PHONE_ALREADY_EXISTS',
        })
      }
      throw err
    }

    this.logger.log(
      `Field agent ${agentUserId} onboarded merchant ${merchantId} with ${productsCreated} products`,
    )

    return { merchantId, userId, productsCreated }
  }
}
