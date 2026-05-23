/**
 * VoiceOrdersRepository — Story 12.3: Arabic Voice Ordering
 *
 * Fetches available products scoped to a neighborhood.
 * Mirrors ProductsRepository visibility predicates (Story 3.4):
 *   isAvailable=true, merchant.isActive=true, neighborhoodId match.
 */
import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'

export interface AvailableProductRow {
  id: string
  name: string
  price: number
  merchantId: string
  merchantName: string
}

@Injectable()
export class VoiceOrdersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Fetch all available products in a neighborhood from active merchants.
   * Results are ordered by name for deterministic output.
   */
  async findAvailableProducts(neighborhoodId: string): Promise<AvailableProductRow[]> {
    const products = await this.prisma.product.findMany({
      where: {
        neighborhoodId,
        isAvailable: true,
        merchant: { isActive: true },
      },
      select: {
        id: true,
        name: true,
        price: true,
        merchantId: true,
        merchant: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
    })

    return products.map((p) => ({
      id: p.id,
      name: p.name,
      price: Number(p.price),
      merchantId: p.merchantId,
      merchantName: p.merchant.name,
    }))
  }
}
