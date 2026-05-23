/**
 * DarkStoresRepository — Story 12.7: Dark Store Pilot Fulfillment
 *
 * Data access layer. All Prisma queries for dark stores, coverage, inventory.
 */
import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type { DarkStore, DarkStoreInventoryItem } from '@hamama/shared-types'

export interface DarkStoreEligibility {
  darkStoreId: string
  darkStoreNameAr: string
  syntheticMerchantId: string
  etaMinutes: number
}

function toDto(
  ds: {
    id: string
    nameAr: string
    city: string
    gpsLat: { toNumber(): number }
    gpsLng: { toNumber(): number }
    operatingHoursJson: unknown
    isActive: boolean
    syntheticMerchantId: string
    createdAt: Date
    updatedAt: Date
    neighborhoodCoverage: { neighborhoodId: string }[]
  },
): DarkStore {
  return {
    id: ds.id,
    nameAr: ds.nameAr,
    city: ds.city,
    neighborhoodCoverageIds: ds.neighborhoodCoverage.map((n) => n.neighborhoodId),
    gpsLat: ds.gpsLat.toNumber(),
    gpsLng: ds.gpsLng.toNumber(),
    operatingHours: ds.operatingHoursJson as { open: string; close: string },
    isActive: ds.isActive,
    syntheticMerchantId: ds.syntheticMerchantId,
    createdAt: ds.createdAt.toISOString(),
    updatedAt: ds.updatedAt.toISOString(),
  }
}

const DS_SELECT = {
  id: true,
  nameAr: true,
  city: true,
  gpsLat: true,
  gpsLng: true,
  operatingHoursJson: true,
  isActive: true,
  syntheticMerchantId: true,
  createdAt: true,
  updatedAt: true,
  neighborhoodCoverage: { select: { neighborhoodId: true } },
} as const

@Injectable()
export class DarkStoresRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: {
    nameAr: string
    city: string
    gpsLat: number
    gpsLng: number
    operatingHoursJson: object
    isActive: boolean
    syntheticMerchantId: string
    neighborhoodCoverageIds: string[]
  }): Promise<DarkStore> {
    const ds = await this.prisma.darkStore.create({
      data: {
        nameAr: data.nameAr,
        city: data.city,
        gpsLat: data.gpsLat,
        gpsLng: data.gpsLng,
        operatingHoursJson: data.operatingHoursJson,
        isActive: data.isActive,
        syntheticMerchantId: data.syntheticMerchantId,
        neighborhoodCoverage: {
          create: data.neighborhoodCoverageIds.map((neighborhoodId) => ({ neighborhoodId })),
        },
      },
      select: DS_SELECT,
    })
    return toDto(ds)
  }

  async findAll(): Promise<DarkStore[]> {
    const rows = await this.prisma.darkStore.findMany({
      orderBy: { createdAt: 'desc' },
      select: DS_SELECT,
    })
    return rows.map(toDto)
  }

  async findById(id: string): Promise<DarkStore | null> {
    const ds = await this.prisma.darkStore.findUnique({ where: { id }, select: DS_SELECT })
    if (!ds) return null
    return toDto(ds)
  }

  async update(
    id: string,
    data: {
      nameAr?: string
      city?: string
      gpsLat?: number
      gpsLng?: number
      operatingHoursJson?: object
      isActive?: boolean
      neighborhoodCoverageIds?: string[]
    },
  ): Promise<DarkStore> {
    const { neighborhoodCoverageIds, ...fields } = data

    const ds = await this.prisma.$transaction(async (tx) => {
      if (neighborhoodCoverageIds !== undefined) {
        await tx.darkStoreNeighborhood.deleteMany({ where: { darkStoreId: id } })
        await tx.darkStoreNeighborhood.createMany({
          data: neighborhoodCoverageIds.map((neighborhoodId) => ({ darkStoreId: id, neighborhoodId })),
          skipDuplicates: true,
        })
      }
      return tx.darkStore.update({
        where: { id },
        data: fields,
        select: DS_SELECT,
      })
    })
    return toDto(ds)
  }

  /** Bulk upsert inventory rows for a dark store. */
  async upsertInventory(
    darkStoreId: string,
    items: { productId: string; stockLevel: number; isAvailable: boolean; etaMinutes: number }[],
  ): Promise<void> {
    for (const item of items) {
      await this.prisma.darkStoreInventory.upsert({
        where: { uq_dark_store_inventory: { darkStoreId, productId: item.productId } },
        update: {
          stockLevel: item.stockLevel,
          isAvailable: item.isAvailable,
          etaMinutes: item.etaMinutes,
        },
        create: {
          darkStoreId,
          productId: item.productId,
          stockLevel: item.stockLevel,
          isAvailable: item.isAvailable,
          etaMinutes: item.etaMinutes,
        },
      })
    }
  }

  async findInventory(darkStoreId: string): Promise<DarkStoreInventoryItem[]> {
    const rows = await this.prisma.darkStoreInventory.findMany({
      where: { darkStoreId },
      orderBy: { updatedAt: 'desc' },
    })
    return rows.map((r) => ({
      id: r.id,
      darkStoreId: r.darkStoreId,
      productId: r.productId,
      stockLevel: r.stockLevel,
      isAvailable: r.isAvailable,
      etaMinutes: r.etaMinutes,
      updatedAt: r.updatedAt.toISOString(),
    }))
  }

  /**
   * Find an eligible dark store for a given product + neighborhood.
   *
   * Eligibility:
   *   - DarkStore.isActive = true
   *   - DarkStoreNeighborhood covers neighborhoodId
   *   - DarkStoreInventory.isAvailable = true for this productId
   *   - Current local time is within operatingHours
   *
   * Returns null when no eligible dark store is found.
   */
  async findEligibleFulfillment(
    productId: string,
    neighborhoodId: string,
  ): Promise<DarkStoreEligibility | null> {
    const rows = await this.prisma.darkStore.findMany({
      where: {
        isActive: true,
        neighborhoodCoverage: { some: { neighborhoodId } },
        inventory: { some: { productId, isAvailable: true } },
      },
      select: {
        id: true,
        nameAr: true,
        syntheticMerchantId: true,
        operatingHoursJson: true,
        inventory: {
          where: { productId, isAvailable: true },
          select: { etaMinutes: true },
        },
      },
    })

    if (rows.length === 0) return null

    const nowHhmm = nowAsHhmm()

    for (const ds of rows) {
      const hours = ds.operatingHoursJson as { open: string; close: string }
      if (isWithinHours(nowHhmm, hours.open, hours.close)) {
        const eta = ds.inventory[0]?.etaMinutes ?? 30
        return {
          darkStoreId: ds.id,
          darkStoreNameAr: ds.nameAr,
          syntheticMerchantId: ds.syntheticMerchantId,
          etaMinutes: eta,
        }
      }
    }

    return null
  }
}

/** Returns current time as 'HH:MM' string (local time). */
function nowAsHhmm(): string {
  const now = new Date()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

/** Returns true if current time is between open and close (both 'HH:MM'). */
function isWithinHours(current: string, open: string, close: string): boolean {
  // Simple string comparison works for 'HH:MM' same-day ranges
  return current >= open && current <= close
}
