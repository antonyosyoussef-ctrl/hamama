/**
 * CartService — Story 3.6 AC6/AC9
 *
 * Validates cart items availability before checkout.
 * Uses a single batch query — no N+1.
 */
import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type { ValidateCartDto } from './dto/validate-cart.dto'

export interface CartValidationResult {
  valid: boolean
  unavailableItems: Array<{
    productId: string
    productName: string
    reason: 'out_of_stock' | 'merchant_inactive'
  }>
}

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async validateCart(dto: ValidateCartDto): Promise<CartValidationResult> {
    if (dto.items.length === 0) {
      return { valid: true, unavailableItems: [] }
    }

    const productIds = dto.items.map((item) => item.productId)

    // Single batch query — all products + their merchants
    const products = await this.prisma.product.findMany({
      where: {
        id: { in: productIds },
        neighborhoodId: dto.neighborhoodId,
      },
      include: {
        merchant: { select: { id: true, isActive: true } },
      },
    })

    const productMap = new Map(products.map((p) => [p.id, p]))

    const unavailableItems: CartValidationResult['unavailableItems'] = []

    for (const item of dto.items) {
      const product = productMap.get(item.productId)

      if (!product) {
        // Product not found in this neighborhood
        unavailableItems.push({
          productId: item.productId,
          productName: 'Unknown',
          reason: 'out_of_stock',
        })
        continue
      }

      if (!product.merchant.isActive) {
        unavailableItems.push({
          productId: item.productId,
          productName: product.name,
          reason: 'merchant_inactive',
        })
        continue
      }

      if (!product.isAvailable) {
        unavailableItems.push({
          productId: item.productId,
          productName: product.name,
          reason: 'out_of_stock',
        })
      }
    }

    return {
      valid: unavailableItems.length === 0,
      unavailableItems,
    }
  }
}
