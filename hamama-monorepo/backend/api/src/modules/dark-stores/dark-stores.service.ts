/**
 * DarkStoresService — Story 12.7: Dark Store Pilot Fulfillment
 *
 * Business logic for:
 *  - Admin CRUD (create, update, inventory upsert)
 *  - Internal eligibility helper used by search/recommendations/checkout
 *  - Audit log writes for every admin mutation (NFR-02.6)
 *  - Synthetic Merchant row creation at dark-store setup time
 */
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { DarkStoresRepository, DarkStoreEligibility } from './dark-stores.repository'
import type {
  DarkStore,
  DarkStoreInventoryItem,
  CreateDarkStoreRequest,
  UpdateDarkStoreRequest,
  BulkUpsertInventoryRequest,
  DarkStoreListResponse,
  DarkStoreInventoryResponse,
} from '@hamama/shared-types'

/** Sentinel neighborhood ID used for synthetic Merchant rows. */
const SYNTHETIC_MERCHANT_NEIGHBORHOOD_FALLBACK = '00000000-0000-0000-0000-000000000001'

@Injectable()
export class DarkStoresService {
  private readonly logger = new Logger(DarkStoresService.name)

  constructor(
    private readonly repo: DarkStoresRepository,
    private readonly prisma: PrismaService,
  ) {}

  // ── Admin: Create ──────────────────────────────────────────────────────────

  async createDarkStore(adminUid: string, dto: CreateDarkStoreRequest): Promise<DarkStore> {
    this.validateCreateRequest(dto)

    // Resolve a valid neighborhoodId for the synthetic merchant (first covered neighborhood).
    const primaryNeighborhoodId = dto.neighborhoodCoverageIds[0]!

    // Create synthetic Merchant row (isHamamaOperated=true, active immediately).
    // Synthetic merchants share a synthetic User record keyed by a deterministic placeholder.
    const syntheticMerchant = await this.prisma.$transaction(async (tx) => {
      // We need a User row for the Merchant FK — use a synthetic admin-owned user
      // or reuse the admin's user id as owner. For the pilot, the admin user IS the owner.
      const adminUser = await tx.user.findUnique({ where: { id: adminUid }, select: { id: true } })
      if (!adminUser) throw new NotFoundException({ message: 'Admin user not found', code: 'ADMIN_NOT_FOUND' })

      // Create synthetic User for the dark-store merchant (no real login, no phone collision)
      const syntheticPhone = `DS${Date.now().toString().slice(-10)}`
      const syntheticUser = await tx.user.create({
        data: {
          phone: syntheticPhone,
          role: 'merchant',
          neighborhoodId: primaryNeighborhoodId,
        },
        select: { id: true },
      })

      const merchant = await tx.merchant.create({
        data: {
          userId: syntheticUser.id,
          name: `محل حمامة`,
          isActive: true,
          neighborhoodId: primaryNeighborhoodId,
          isHamamaOperated: true,
        },
        select: { id: true },
      })

      return merchant
    })

    const darkStore = await this.repo.create({
      nameAr: dto.nameAr,
      city: dto.city,
      gpsLat: dto.gpsLat,
      gpsLng: dto.gpsLng,
      operatingHoursJson: dto.operatingHours,
      isActive: true,
      syntheticMerchantId: syntheticMerchant.id,
      neighborhoodCoverageIds: dto.neighborhoodCoverageIds,
    })

    await this.writeAuditLog(adminUid, 'dark_store_created', 'dark_store', darkStore.id)

    return darkStore
  }

  // ── Admin: Update ──────────────────────────────────────────────────────────

  async updateDarkStore(adminUid: string, id: string, dto: UpdateDarkStoreRequest): Promise<DarkStore> {
    const existing = await this.repo.findById(id)
    if (!existing) throw new NotFoundException({ message: 'المحل غير موجود', code: 'DARK_STORE_NOT_FOUND' })

    const updated = await this.repo.update(id, {
      nameAr: dto.nameAr,
      city: dto.city,
      gpsLat: dto.gpsLat,
      gpsLng: dto.gpsLng,
      operatingHoursJson: dto.operatingHours,
      isActive: dto.isActive,
      neighborhoodCoverageIds: dto.neighborhoodCoverageIds,
    })

    await this.writeAuditLog(adminUid, 'dark_store_updated', 'dark_store', id)

    return updated
  }

  // ── Admin: Inventory Upsert ────────────────────────────────────────────────

  async upsertInventory(
    adminUid: string,
    darkStoreId: string,
    dto: BulkUpsertInventoryRequest,
  ): Promise<DarkStoreInventoryResponse> {
    const existing = await this.repo.findById(darkStoreId)
    if (!existing) throw new NotFoundException({ message: 'المحل غير موجود', code: 'DARK_STORE_NOT_FOUND' })

    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException({ message: 'قائمة المنتجات فارغة', code: 'EMPTY_INVENTORY' })
    }

    const items = dto.items.map((i) => ({
      productId: i.productId,
      stockLevel: i.stockLevel,
      isAvailable: i.isAvailable,
      etaMinutes: i.etaMinutes ?? 30,
    }))

    await this.repo.upsertInventory(darkStoreId, items)
    await this.writeAuditLog(adminUid, 'dark_store_inventory_upserted', 'dark_store', darkStoreId)

    const updated = await this.repo.findInventory(darkStoreId)
    return { darkStoreId, items: updated, total: updated.length }
  }

  // ── Admin: List / Detail ───────────────────────────────────────────────────

  async listDarkStores(): Promise<DarkStoreListResponse> {
    const darkStores = await this.repo.findAll()
    return { darkStores, total: darkStores.length }
  }

  async getDarkStore(id: string): Promise<{ darkStore: DarkStore; inventory: DarkStoreInventoryItem[] }> {
    const darkStore = await this.repo.findById(id)
    if (!darkStore) throw new NotFoundException({ message: 'المحل غير موجود', code: 'DARK_STORE_NOT_FOUND' })
    const inventory = await this.repo.findInventory(id)
    return { darkStore, inventory }
  }

  // ── Internal Eligibility Helper ────────────────────────────────────────────

  /**
   * Used by search/recommendations and checkout assignment.
   * Returns null if no dark store can fulfill this product for this neighborhood.
   */
  async findEligibleFulfillment(
    productId: string,
    neighborhoodId: string,
  ): Promise<DarkStoreEligibility | null> {
    return this.repo.findEligibleFulfillment(productId, neighborhoodId)
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private validateCreateRequest(dto: CreateDarkStoreRequest): void {
    if (!dto.nameAr?.trim()) throw new BadRequestException({ message: 'اسم المحل مطلوب', code: 'NAME_REQUIRED' })
    if (!dto.city?.trim()) throw new BadRequestException({ message: 'المدينة مطلوبة', code: 'CITY_REQUIRED' })
    if (!dto.neighborhoodCoverageIds?.length) throw new BadRequestException({ message: 'الأحياء المغطاة مطلوبة', code: 'NEIGHBORHOODS_REQUIRED' })
    if (!dto.operatingHours?.open || !dto.operatingHours?.close) throw new BadRequestException({ message: 'ساعات العمل مطلوبة', code: 'HOURS_REQUIRED' })
  }

  private async writeAuditLog(
    adminUid: string,
    action: string,
    entityType: string,
    entityId: string,
  ): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: { action, entityType, entityId, performedBy: adminUid },
      })
    } catch (err) {
      this.logger.warn(`Audit log write failed: ${String(err)}`)
    }
  }
}
