import { Injectable } from '@nestjs/common'
import type {
  RecommendationFlashDealSummary,
  RecommendationMode,
  RecommendationSource,
  RecommendedProduct,
  RecommendationsResponse,
} from '@hamama/shared-types'
import {
  ActiveRecommendationFlashDeal,
  BestSellerRecommendationRow,
  PersonalizedRecommendationRow,
  RecommendationProductRow,
  RecommendationsRepository,
} from './recommendations.repository'

interface ScoredRecommendation {
  product: RecommendedProduct
  sortName: string
}

@Injectable()
export class RecommendationsService {
  constructor(private readonly recommendationsRepository: RecommendationsRepository) {}

  async getProductRecommendations(
    customerId: string,
    neighborhoodId: string,
    limit: number = 10,
  ): Promise<RecommendationsResponse> {
    const safeLimit = Math.min(Math.max(limit, 1), 30)
    const candidateLimit = safeLimit * 2

    const [hasHistory, activeDeals] = await Promise.all([
      this.recommendationsRepository.hasDeliveredOrders(customerId),
      this.recommendationsRepository.findActiveFlashDealsForNeighborhood(neighborhoodId),
    ])

    const flashDealByProduct = this.createFlashDealMap(activeDeals)
    const flashDealRows = await this.recommendationsRepository.findAvailableProductsByIds(
      neighborhoodId,
      [...flashDealByProduct.keys()],
    )

    if (hasHistory) {
      const historyRows = await this.recommendationsRepository.findPersonalizedCandidates(
        customerId,
        neighborhoodId,
        candidateLimit,
      )
      const personalized = this.rankPersonalized(historyRows, flashDealRows, flashDealByProduct, safeLimit)
      if (personalized.products.length > 0) return personalized
    }

    return this.rankFallback(neighborhoodId, flashDealRows, flashDealByProduct, safeLimit)
  }

  private async rankFallback(
    neighborhoodId: string,
    flashDealRows: RecommendationProductRow[],
    flashDealByProduct: Map<string, RecommendationFlashDealSummary>,
    limit: number,
  ): Promise<RecommendationsResponse> {
    const candidateLimit = limit * 2
    let baseRows = await this.recommendationsRepository.findBestSellers(neighborhoodId, candidateLimit)

    if (baseRows.length === 0) {
      const newestRows = await this.recommendationsRepository.findNewestAvailable(neighborhoodId, candidateLimit)
      baseRows = newestRows.map((row) => ({ ...row, orderCount: 0, lastOrderedAt: new Date(0) }))
    }

    const scored: ScoredRecommendation[] = []

    for (const row of baseRows) {
      const orderCount = 'orderCount' in row ? row.orderCount : 0
      const flashDeal = flashDealByProduct.get(row.id)
      const source: RecommendationSource = flashDeal ? 'flash_deal' : 'neighborhood_bestseller'
      scored.push({
        product: this.toRecommendedProduct(row, source, source === 'flash_deal' ? 'عرض فلاش قريب منك' : 'الأكتر طلباً في حيك', orderCount * 20 + (flashDeal ? 60 : 0), flashDeal),
        sortName: row.name,
      })
    }

    for (const row of flashDealRows) {
      const flashDeal = flashDealByProduct.get(row.id)
      if (!flashDeal) continue
      scored.push({
        product: this.toRecommendedProduct(row, 'flash_deal', 'عرض فلاش قريب منك', 80, flashDeal),
        sortName: row.name,
      })
    }

    // Story 12.7: If no merchant products, surface dark-store products as fallback.
    if (scored.length === 0) {
      const dsRows = await this.recommendationsRepository.findDarkStoreAvailableProducts(
        neighborhoodId,
        candidateLimit,
      )
      for (const row of dsRows) {
        scored.push({
          product: {
            ...this.toRecommendedProduct(row, 'neighborhood_bestseller', 'متاح في محل حمامة', 10),
            fulfillmentSource: 'hamama_dark_store' as const,
            darkStoreId: row.darkStoreId,
            etaMinutes: row.etaMinutes,
            darkStoreNameAr: row.darkStoreNameAr,
          },
          sortName: row.name,
        })
      }
    }

    return this.toResponse('fallback', scored, limit)
  }

  private rankPersonalized(
    historyRows: PersonalizedRecommendationRow[],
    flashDealRows: RecommendationProductRow[],
    flashDealByProduct: Map<string, RecommendationFlashDealSummary>,
    limit: number,
  ): RecommendationsResponse {
    const scored: ScoredRecommendation[] = []

    for (const row of historyRows) {
      const flashDeal = flashDealByProduct.get(row.id)
      const daysSinceLastPurchase = this.daysSince(row.lastPurchasedAt)
      const source: RecommendationSource = flashDeal
        ? 'flash_deal'
        : daysSinceLastPurchase >= 7
          ? 'reorder_timing'
          : 'purchase_history'
      const reason = source === 'flash_deal'
        ? 'منتج طلبته قبل كده وعليه عرض دلوقتي'
        : source === 'reorder_timing'
          ? 'ممكن تكون محتاجه تاني'
          : 'من طلباتك السابقة'
      const score = row.purchaseCount * 25 + Math.min(daysSinceLastPurchase, 30) + (flashDeal ? 70 : 0)

      scored.push({
        product: this.toRecommendedProduct(row, source, reason, score, flashDeal),
        sortName: row.name,
      })
    }

    for (const row of flashDealRows) {
      const flashDeal = flashDealByProduct.get(row.id)
      if (!flashDeal) continue
      scored.push({
        product: this.toRecommendedProduct(row, 'flash_deal', 'عرض فلاش في حيك', 65, flashDeal),
        sortName: row.name,
      })
    }

    return this.toResponse('personalized', scored, limit)
  }

  private createFlashDealMap(activeDeals: ActiveRecommendationFlashDeal[]): Map<string, RecommendationFlashDealSummary> {
    const map = new Map<string, RecommendationFlashDealSummary>()
    for (const deal of activeDeals) {
      if (deal.expiresAt.getTime() <= Date.now()) continue
      map.set(deal.productId, {
        dealId: deal.id,
        discountPercent: deal.discountPercent,
        dealPrice: deal.dealPrice,
        expiresAt: deal.expiresAt.toISOString(),
      })
    }
    return map
  }

  private toRecommendedProduct(
    row: RecommendationProductRow,
    source: RecommendationSource,
    reason: string,
    score: number,
    flashDeal?: RecommendationFlashDealSummary,
  ): RecommendedProduct {
    return {
      id: row.id,
      name: row.name,
      category: row.category,
      price: row.price,
      merchantId: row.merchantId,
      merchantName: row.merchantName,
      merchantPhotoUrl: row.merchantPhotoUrl ?? undefined,
      isAvailable: row.isAvailable,
      neighborhoodId: row.neighborhoodId,
      recommendationSource: source,
      recommendationReason: reason,
      score,
      ...(flashDeal ? { flashDeal } : {}),
    }
  }

  private toResponse(
    mode: RecommendationMode,
    scored: ScoredRecommendation[],
    limit: number,
  ): RecommendationsResponse {
    const deduped = new Map<string, ScoredRecommendation>()
    for (const item of scored) {
      const existing = deduped.get(item.product.id)
      if (!existing || item.product.score > existing.product.score) {
        deduped.set(item.product.id, item)
      }
    }

    const ranked = [...deduped.values()].sort((a, b) => {
      const scoreDelta = b.product.score - a.product.score
      if (scoreDelta !== 0) return scoreDelta
      return a.sortName.localeCompare(b.sortName, 'ar')
    })

    const products = ranked.slice(0, limit).map((item) => item.product)
    return {
      mode,
      products,
      total: ranked.length,
    }
  }

  private daysSince(date: Date): number {
    const ms = Date.now() - new Date(date).getTime()
    return Math.max(0, Math.floor(ms / (24 * 60 * 60 * 1000)))
  }
}