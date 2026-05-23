import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type { NearestNeighborhoodDto } from './dto/nearest-neighborhood.dto'

interface NeighborhoodListItem {
  id: string
  displayNameAr: string
  radiusKm: number
  isActive: boolean
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180)
}

function distanceKmBetween(
  firstLat: number,
  firstLng: number,
  secondLat: number,
  secondLng: number,
): number {
  const earthRadiusKm = 6371
  const deltaLat = toRadians(secondLat - firstLat)
  const deltaLng = toRadians(secondLng - firstLng)
  const firstLatRad = toRadians(firstLat)
  const secondLatRad = toRadians(secondLat)

  const haversine =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(firstLatRad) * Math.cos(secondLatRad) * Math.sin(deltaLng / 2) ** 2

  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
}

/**
 * NeighborhoodsRepository — Story 3.1
 *
 * Location lookup for customer onboarding and GPS picker flows.
 */
@Injectable()
export class NeighborhoodsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Find the nearest active neighborhood to a GPS coordinate.
   * Returns null if no neighborhood contains the given point.
   */
  async findNearest(lat: number, lng: number): Promise<NearestNeighborhoodDto | null> {
    const neighborhoods = await this.prisma.neighborhood.findMany({
      where: { isActive: true },
      select: {
        id: true,
        displayNameAr: true,
        centerLat: true,
        centerLng: true,
        radiusKm: true,
        merchants: {
          where: { isActive: true },
          select: { id: true },
        },
      },
    })

    const nearest = neighborhoods
      .map((neighborhood) => ({
        neighborhood,
        distanceKm: distanceKmBetween(
          Number(neighborhood.centerLat),
          Number(neighborhood.centerLng),
          lat,
          lng,
        ),
      }))
      .filter(({ neighborhood, distanceKm }) => distanceKm <= Number(neighborhood.radiusKm))
      .sort((a, b) => a.distanceKm - b.distanceKm)[0]

    if (!nearest) return null

    const { neighborhood } = nearest
    return {
      id: neighborhood.id,
      displayNameAr: neighborhood.displayNameAr,
      activeShopCount: neighborhood.merchants.length,
    }
  }

  /**
   * Return all active neighborhoods ordered alphabetically by Arabic display name.
   * Used for manual selection fallback when GPS is denied (AC3).
   */
  async findAll(): Promise<NeighborhoodListItem[]> {
    const rows = await this.prisma.neighborhood.findMany({
      where: { isActive: true },
      select: { id: true, displayNameAr: true, radiusKm: true, isActive: true },
      orderBy: { displayNameAr: 'asc' },
    })

    return rows.map((r) => ({
      id: r.id,
      displayNameAr: r.displayNameAr,
      radiusKm: Number(r.radiusKm),
      isActive: r.isActive,
    }))
  }
}
