/**
 * Orders Service — Story 3.7: One-Tap Reorder + Story 4.1: Checkout Flow + Story 4.4: Order Cancellation + Story 4.5: Real-Time Tracking + Story 5.3: Audio Alert + Story 6.1: Driver Assignment + Story 6.2: Per-Merchant Pickup Confirmation + Story 6.3: Delivery Photo Confirmation + Story 7.1: Driver Identity Card + Story 7.2: One-Tap Emoji Rating Flow + Story 7.3: Referral Link Generation & Auto-Apply + Story 7.4: First-Order DelightMoment Animation + Story 11.4: Loyalty Points (حمامة بوينتس) + Story 12.6: Hamama Pay Checkout & Refunds + Story 14-2: Driver Gamification Challenges + Story 15-1: Payment Retry
 *
 * Handles reorder logic, last-order detail retrieval,
 * order creation (checkout flow), order cancellation, live order tracking,
 * merchant new-order alert emission, driver assignment with route sequencing,
 * delivery photo confirmation, driver identity card retrieval, order rating, referral discount,
 * first-order delight animation eligibility + coupon issuance, and loyalty points earning/redemption.
 */
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
  Optional,
} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { FcmService } from '../fcm/fcm.service'
import { StorageService } from '../storage/storage.service'
import type {
  ReorderResponse,
  ReorderItem,
  ExcludedReorderItem,
  MerchantSubstitution,
  LastOrderDetail,
  CreateOrderResponse,
  ConfirmCashDeliveryResponse,
  OrderDetailResponse,
  CancelOrderResponse,
  OrderTrackingResponse,
  CallDriverResponse,
  CustomerDriverIdentityCard,
  MerchantNewOrderEvent,
  AssignDriverResponse,
  DriverRoute,
  DriverStop,
  DriverAssignmentEvent,
  PickupConfirmationResponse,
  PickupStopUpdatedEvent,
  DeliveryConfirmationResponse,
  AdminDeliveryPhotoResponse,
  OrderRatingResponse,
  AckFirstOrderDelightResponse,
} from '@hamama/shared-types'
import type { OrderStatus } from '@hamama/shared-types'
import type { CreateOrderDto } from './dto/create-order.dto'
import type { ConfirmCashDeliveryDto } from './dto/confirm-cash-delivery.dto'
import type { RateOrderDto } from './dto/rate-order.dto'
import { OrdersGateway } from './orders.gateway'
import { InjectQueue } from '@nestjs/bullmq'
import type { Queue } from 'bullmq'
import { ORDER_TIMEOUT_QUEUE } from '../merchant-orders/order-timeout.processor'
import { DriverTierService } from '../driver/driver-tier.service'
import { ReferralService } from '../referral/referral.service'
import { SmsService } from '../sms/sms.service'
import { LoyaltyService } from '../loyalty/loyalty.service'
import { FlashDealsService } from '../flash-deals/flash-deals.service'
import { WalletService } from '../wallet/wallet.service'
import { CitiesService } from '../cities/cities.service'
import type { DriverGamificationService } from '../driver-gamification/driver-gamification.service'
import { PolicyContentService } from '../policy-content/policy-content.service'
import { areLocalQueuesDisabled } from '../../common/local-runtime'
import { retryWithBackoff } from '../../common/retry.util'
import { randomUUID } from 'crypto'

/** Story 15-1: Fallback flat delivery fee used when merchant has no fee config */
const DEFAULT_DELIVERY_FEE_EGP = 15.0

/** Story 11.1: Hamama Plus subscription discount percentage */
const HAMAMA_PLUS_DISCOUNT_PCT = 0.10

/** MVP estimated delivery time range (minutes) */
const ETA_MINUTES = { min: 20, max: 35 }

/** Maximum merchants allowed in a single order */
const MAX_MERCHANTS = 3

/**
 * Mask a driver phone number for display — shows first 3 + last 4 digits.
 * Story 7.1 AC2: real phone must never reach the customer app.
 * Example: '01012345678' → '010****5678'
 */
function maskDriverPhone(phone: string): string {
  if (phone.length < 8) return '***'
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`
}

/** Acceptance timeout before order is auto-cancelled — Story 5.3 AC5 */
const ORDER_ACCEPTANCE_TIMEOUT_MS = 3 * 60 * 1000

/**
 * Rank a list of eligible driver candidates for assignment.
 *
 * Story 6.6 AC4:  Star Drivers are ranked first when the customer is senior.
 * Story 6.7 AC6:  VIP drivers get highest priority (above Star) for senior customers.
 *                 Standard drivers are excluded when `seniorHardFilter = true`.
 *
 * @param drivers          - Array of eligible driver records (must have `tier` field)
 * @param isSeniorCustomer - Whether the placing customer is flagged as senior
 * @param seniorHardFilter - When true, standard-tier drivers are excluded from the pool
 *                           (Story 7.5 senior hard-filter — always VIP/Star only)
 * @returns Sorted (and optionally filtered) driver array
 */
export function rankDriverCandidates<T extends { tier: string }>(
  drivers: T[],
  isSeniorCustomer: boolean,
  seniorHardFilter = false,
): T[] {
  if (!isSeniorCustomer) return drivers

  const pool = seniorHardFilter
    ? drivers.filter((d) => d.tier === 'vip' || d.tier === 'star')
    : drivers

  // Story 6.7 AC6: VIP first, then Star, then Standard (within each group preserve relative order)
  return [
    ...pool.filter((d) => d.tier === 'vip'),
    ...pool.filter((d) => d.tier === 'star'),
    ...pool.filter((d) => d.tier !== 'vip' && d.tier !== 'star'),
  ]
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcmService: FcmService,
    @Optional() private readonly storageService?: StorageService,
    @Optional() private readonly ordersGateway?: OrdersGateway,
    @Optional() @InjectQueue(ORDER_TIMEOUT_QUEUE) private readonly orderTimeoutQueue?: Queue,
    @Optional() private readonly driverTierService?: DriverTierService,
    @Optional() private readonly referralService?: ReferralService,
    @Optional() private readonly smsService?: SmsService,
    @Optional() private readonly loyaltyService?: LoyaltyService,
    @Optional() private readonly flashDealsService?: FlashDealsService,
    @Optional() private readonly walletService?: WalletService,
    @Optional() private readonly citiesService?: CitiesService,
    @Optional() private readonly gamificationService?: DriverGamificationService,
    @Optional() private readonly policyContentService?: PolicyContentService,
  ) {}

  /**
   * Reorder a previously delivered order.
   * Checks item availability, performs merchant substitution for inactive merchants.
   *
   * Security: verifies order belongs to customerId.
   * Multi-tenancy: alternative merchant lookup scoped to neighborhoodId.
   */
  async reorder(
    orderId: string,
    customerId: string,
    neighborhoodId: string,
  ): Promise<ReorderResponse> {
    // 1. Fetch order with items, products, and merchants in one query (no N+1)
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            product: {
              include: {
                merchant: true,
              },
            },
            merchant: true,
          },
        },
      },
    })

    if (!order) {
      throw new NotFoundException({
        message: 'Order not found',
        code: 'ORDER_NOT_FOUND',
      })
    }

    // Security: verify ownership
    if (order.customerId !== customerId) {
      throw new NotFoundException({
        message: 'Order not found',
        code: 'ORDER_NOT_FOUND',
      })
    }

    // Only delivered orders can be reordered
    if (order.status !== 'delivered') {
      throw new BadRequestException({
        message: 'Only delivered orders can be reordered',
        code: 'ORDER_NOT_DELIVERED',
      })
    }

    const addedItems: ReorderItem[] = []
    const excludedItems: ExcludedReorderItem[] = []
    const substitutedMerchants: MerchantSubstitution[] = []

    // 2. Process each order item
    for (const item of order.items) {
      const product = item.product
      const merchant = item.merchant

      // Product deleted (null) or not available
      if (!product) {
        excludedItems.push({
          productId: item.productId,
          productName: item.productName,
          reason: 'product_deleted',
        })
        continue
      }

      if (!product.isAvailable) {
        excludedItems.push({
          productId: item.productId,
          productName: item.productName,
          reason: 'out_of_stock',
        })
        continue
      }

      // Product available — check merchant
      if (merchant.isActive) {
        // Happy path: product available, merchant active
        addedItems.push({
          productId: item.productId,
          productName: item.productName,
          merchantId: merchant.id,
          merchantName: merchant.name,
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
        })
      } else {
        // Merchant inactive — try substitution
        const altProduct = await this.prisma.product.findFirst({
          where: {
            name: product.name,
            category: product.category,
            neighborhoodId: neighborhoodId,
            isAvailable: true,
            merchant: {
              isActive: true,
              id: { not: merchant.id },
            },
          },
          include: {
            merchant: true,
          },
        })

        if (altProduct) {
          addedItems.push({
            productId: altProduct.id,
            productName: altProduct.name,
            merchantId: altProduct.merchant.id,
            merchantName: altProduct.merchant.name,
            quantity: item.quantity,
            unitPrice: Number(altProduct.price),
          })
          substitutedMerchants.push({
            productId: item.productId,
            originalMerchantId: merchant.id,
            originalMerchantName: merchant.name,
            newMerchantId: altProduct.merchant.id,
            newMerchantName: altProduct.merchant.name,
          })
        } else {
          excludedItems.push({
            productId: item.productId,
            productName: item.productName,
            reason: 'merchant_inactive',
          })
        }
      }
    }

    return { addedItems, excludedItems, substitutedMerchants }
  }

  /**
   * Get full details of the last delivered order for a customer.
   * Returns null if no delivered orders exist.
   */
  async getLastOrderDetail(customerId: string): Promise<LastOrderDetail | null> {
    const order = await this.prisma.order.findFirst({
      where: {
        customerId,
        status: 'delivered',
      },
      orderBy: { createdAt: 'desc' },
      include: {
        items: {
          include: {
            merchant: true,
          },
        },
      },
    })

    if (!order) {
      return null
    }

    return {
      orderId: order.id,
      totalAmount: Number(order.totalAmount),
      createdAt: order.createdAt.toISOString(),
      items: order.items.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        merchantId: item.merchantId,
        merchantName: item.merchant.name,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
      })),
    }
  }

  // ─── Story 4.1: Order Creation ──────────────────────────────────────────────

  /**
   * Create a new order from the customer's cart.
   *
   * CRITICAL:
   * - Server-side price validation — recalculate from DB, never trust client.
   * - Wraps order + items + status_history in a single Prisma transaction.
   * - neighborhood_id enforced on every record (multi-tenancy).
   */
  async createOrder(dto: CreateOrderDto, customerId: string): Promise<CreateOrderResponse> {
    // 1. Validate delivery address belongs to customer
    const address = await this.prisma.customerAddress.findUnique({
      where: { id: dto.deliveryAddressId },
    })

    if (!address || address.customerId !== customerId) {
      throw new BadRequestException({
        message: 'Delivery address not found or not owned by customer',
        code: 'INVALID_DELIVERY_ADDRESS',
      })
    }

    // Story 12.8: Reject order if the delivery address's city is not launched
    if (this.citiesService) {
      await this.citiesService.assertNeighborhoodLaunched(dto.neighborhoodId)
    }

    // 2. Validate all items — products available, merchants active, correct neighborhood
    const productIds = dto.items.map((i) => i.productId)
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      include: { merchant: true },
    })

    const productMap = new Map(products.map((p) => [p.id, p]))

    // Verify all products found and validate merchant ownership
    for (const item of dto.items) {
      const product = productMap.get(item.productId)
      if (!product) {
        throw new BadRequestException({
          message: `Product not found: ${item.productId}`,
          code: 'PRODUCT_NOT_FOUND',
        })
      }
      if (!product.isAvailable) {
        throw new BadRequestException({
          message: `Product unavailable: ${product.name}`,
          code: 'PRODUCT_UNAVAILABLE',
        })
      }
      if (!product.merchant.isActive) {
        throw new BadRequestException({
          message: `Merchant inactive: ${product.merchant.name}`,
          code: 'MERCHANT_INACTIVE',
        })
      }
      // Story 12.7: Dark-store synthetic merchants are not scoped to a single neighborhood.
      // Skip neighborhood check for Hamama-operated synthetic merchant items.
      if (!product.merchant.isHamamaOperated && product.neighborhoodId !== dto.neighborhoodId) {
        throw new BadRequestException({
          message: `Product ${product.name} is not in the specified neighborhood`,
          code: 'NEIGHBORHOOD_MISMATCH',
        })
      }
      // Verify merchantId matches the product's actual merchant (prevent spoofing)
      // Story 12.7: Exception for dark-store items — client sends syntheticMerchantId which
      // differs from product.merchantId; validate via isHamamaOperated flag on the specified merchant.
      if (product.merchantId !== item.merchantId) {
        const specifiedMerchant = await this.prisma.merchant.findUnique({
          where: { id: item.merchantId },
          select: { isHamamaOperated: true },
        })
        if (!specifiedMerchant?.isHamamaOperated) {
          throw new BadRequestException({
            message: `Product ${product.name} does not belong to the specified merchant`,
            code: 'MERCHANT_PRODUCT_MISMATCH',
          })
        }
        // Verify product is in this dark store's inventory
        const darkStoreInventory = await this.prisma.darkStoreInventory.findFirst({
          where: { productId: item.productId, darkStore: { syntheticMerchantId: item.merchantId }, isAvailable: true },
        })
        if (!darkStoreInventory) {
          throw new BadRequestException({
            message: `Product ${product.name} is not available from the specified dark store`,
            code: 'DARK_STORE_PRODUCT_UNAVAILABLE',
          })
        }
      }
    }

    // 3. Verify merchant count ≤ MAX_MERCHANTS
    const uniqueMerchants = new Set(dto.items.map((i) => i.merchantId))
    if (uniqueMerchants.size > MAX_MERCHANTS) {
      throw new BadRequestException({
        message: `Maximum ${MAX_MERCHANTS} merchants allowed per order`,
        code: 'TOO_MANY_MERCHANTS',
      })
    }

    // 3b. Story 15-1: Load per-merchant delivery fee configs via raw query (avoids Prisma client
    // type lag when schema is updated without regenerating). Falls back to DEFAULT_DELIVERY_FEE_EGP.
    const uniqueMerchantIds = Array.from(uniqueMerchants)
    const feeConfigRows = await this.prisma.$queryRaw<
      Array<{ id: string; fee_type: string; fee_value: string }>
    >`
      SELECT id, delivery_fee_type AS fee_type, delivery_fee_value::text AS fee_value
      FROM merchants WHERE id = ANY(${uniqueMerchantIds}::uuid[])
    `
    const merchantFeeConfigMap = new Map(
      feeConfigRows.map((r) => [r.id, { type: r.fee_type ?? 'flat', value: parseFloat(r.fee_value ?? String(DEFAULT_DELIVERY_FEE_EGP)) }]),
    )

    // 5. Items total + flash deal prices are calculated in step 5e below.
    // 5b. Story 7.3: Check referral discount eligibility BEFORE transaction
    // Must be outside the transaction to avoid nested $transaction issues with ReferralService.
    const referralDiscountAmount = this.referralService
      ? await this.referralService.getCheckoutDiscount(customerId)
      : 0

    // 5c. Story 11.1: Check active Hamama Plus subscription BEFORE transaction
    const activeSubscription = await this.prisma.customerSubscription.findUnique({
      where: { userId: customerId },
      select: { status: true, expiresAt: true },
    })
    const isSubscriptionActive =
      activeSubscription?.status === 'active' &&
      activeSubscription.expiresAt > new Date()

    // 5d. Story 11.4: Check loyalty points redemption eligibility BEFORE transaction
    const loyaltyPointsToRedeem = (dto.redeemPoints && this.loyaltyService)
      ? await this.loyaltyService.getRedemptionAmount(customerId)
      : 0

    // 5e. Story 11.5: Resolve active flash deal prices for all products in cart BEFORE transaction
    // Server is source of truth — if deal expired, use original price.
    const flashDealMap = new Map<string, { dealId: string; dealPrice: number }>()
    if (this.flashDealsService) {
      await Promise.all(
        dto.items.map(async (item) => {
          const deal = await this.flashDealsService!.getActiveDealPriceForProduct(item.productId)
          if (deal) flashDealMap.set(item.productId, deal)
        }),
      )
    }
    // Products the customer expected to have a flash deal but it's now expired
    const flashDealAppliedProductIds: string[] = []
    const flashDealExpiredProductIds: string[] = []

    // Recalculate itemsTotal using flash deal prices where applicable
    let itemsTotal = 0
    for (const item of dto.items) {
      const product = productMap.get(item.productId)!
      const activeDeal = flashDealMap.get(item.productId)
      const unitPrice = activeDeal ? activeDeal.dealPrice : Number(product.price)
      if (activeDeal) {
        flashDealAppliedProductIds.push(item.productId)
      } else if (item.unitPrice && Number(product.price) > item.unitPrice) {
        // Client sent a lower price (deal price) but deal is no longer active
        flashDealExpiredProductIds.push(item.productId)
      }
      itemsTotal += item.quantity * unitPrice
    }

    // Story 15-1: Compute per-merchant delivery fee breakdown (sum = total delivery fee).
    // merchantSubtotals uses the same prices (flash deal aware) as itemsTotal.
    const merchantFeeBreakdown = new Map<string, number>()
    for (const merchantId of uniqueMerchantIds) {
      const config = merchantFeeConfigMap.get(merchantId) ?? { type: 'flat', value: DEFAULT_DELIVERY_FEE_EGP }
      const merchantSubtotal = dto.items
        .filter((i) => i.merchantId === merchantId)
        .reduce((sum, i) => {
          const p = productMap.get(i.productId)!
          const deal = flashDealMap.get(i.productId)
          return sum + i.quantity * (deal ? deal.dealPrice : Number(p.price))
        }, 0)
      const fee = config.type === 'percent'
        ? Math.round((merchantSubtotal * config.value / 100) * 100) / 100
        : config.value
      merchantFeeBreakdown.set(merchantId, fee)
    }
    const computedDeliveryFee = [...merchantFeeBreakdown.values()].reduce((s, f) => s + f, 0)
    // The actual reservation is also done atomically inside the transaction below.
    if (dto.paymentMethod === 'hamama_pay') {
      if (!this.walletService) {
        throw new BadRequestException({
          message: 'Hamama Pay is not available',
          code: 'WALLET_INSUFFICIENT_BALANCE',
        })
      }
      // Rough pre-check (not enforced, actual check is inside $transaction)
      const wallet = await this.prisma.wallet.findUnique({ where: { customerId } })
      if (!wallet || wallet.availableEgp.lessThan(itemsTotal)) {
        throw new BadRequestException({
          message: 'Insufficient Hamama Pay balance',
          code: 'WALLET_INSUFFICIENT_BALANCE',
        })
      }
    }

    // Story 12.6: Generate reservationRef before the transaction so it can be used as the key
    const walletReservationRef =
      dto.paymentMethod === 'hamama_pay' ? `wallet_reserve_${randomUUID()}` : null

    // Story 15-7: Fetch the currently published failed delivery policy version ID BEFORE
    // the transaction (avoids nesting Prisma queries inside $transaction unnecessarily).
    // Nullable — if no policy is published yet, policyVersionId remains null.
    const policyVersionId = this.policyContentService
      ? await this.policyContentService.getPublishedPolicyIdForKey('failed_delivery_policy')
      : null

    const { order, firstOrder, deliveryFee, totalAmount, referralDiscountApplied, subscriptionDiscountApplied, subscriptionDiscountEGP, loyaltyDiscountApplied, loyaltyDiscountEGP } = await retryWithBackoff(
      () => this.prisma.$transaction(async (tx) => {
        // Check first-order eligibility INSIDE transaction to prevent TOCTOU race
        const isFirst =
          (await tx.order.count({
            where: {
              customerId,
              status: { not: 'cancelled' },
            },
          })) === 0
        // Story 11.1: Free delivery for active subscribers (overrides the normal fee).
        // Story 15-1: Use per-merchant computed fee; override to 0 for first order / subscriber.
        const fee = (isFirst || isSubscriptionActive) ? 0 : computedDeliveryFee

        // Story 11.1: Business rule — apply the BETTER discount, never both.
        // Referral = 15 EGP flat; subscription = 10% of subtotal.
        // Only referral applies on first order; subscription can apply on any order.
        const subscriptionDiscount10Pct = isSubscriptionActive
          ? Math.round(itemsTotal * HAMAMA_PLUS_DISCOUNT_PCT * 100) / 100
          : 0

        // Story 7.3: referral only on first order
        const referralApplicable = referralDiscountAmount > 0 && isFirst

        // Story 11.4: loyalty points (min(balance, 50) EGP value)
        const loyaltyApplicable = loyaltyPointsToRedeem > 0

        // Pick best single discount — never stack (AC4, AC5 from Story 11.4)
        let referralApplied = false
        let subApplied = false
        let loyaltyApplied = false
        let chosenDiscount = 0

        const candidates: Array<{ key: string; value: number }> = []
        if (referralApplicable) candidates.push({ key: 'referral', value: referralDiscountAmount })
        if (subscriptionDiscount10Pct > 0) candidates.push({ key: 'sub', value: subscriptionDiscount10Pct })
        if (loyaltyApplicable) candidates.push({ key: 'loyalty', value: loyaltyPointsToRedeem })

        if (candidates.length > 0) {
          const best = candidates.reduce((a, b) => (b.value > a.value ? b : a))
          chosenDiscount = best.value
          if (best.key === 'referral') referralApplied = true
          else if (best.key === 'sub') subApplied = true
          else loyaltyApplied = true
        }

        const total = Math.max(0, itemsTotal + fee - chosenDiscount)

        // Story 12.6: Reserve wallet balance atomically inside this transaction
        if (dto.paymentMethod === 'hamama_pay' && walletReservationRef && this.walletService) {
          await this.walletService.reserveInTx(customerId, total, walletReservationRef, tx)
        }

        const newOrder = await tx.order.create({
          data: {
            customerId,
            neighborhoodId: dto.neighborhoodId,
            status: 'pending',
            paymentMethod: dto.paymentMethod,
            totalAmount: total,
            deliveryFee: fee,
            referralDiscountEGP: referralApplied ? chosenDiscount : null,
            subscriptionDiscountEGP: subApplied ? chosenDiscount : null,
            loyaltyDiscountEGP: loyaltyApplied ? chosenDiscount : null,
            deliveryAddressId: dto.deliveryAddressId,
            walletReservationRef: walletReservationRef ?? undefined,
            // Story 15-7: record which policy version was active at order placement
            policyVersionId: policyVersionId ?? undefined,
            paymentStatus:
              dto.paymentMethod === 'cash_on_delivery'
                ? 'pending_cash'
                : dto.paymentMethod === 'vodafone_cash' || dto.paymentMethod === 'instapay' || dto.paymentMethod === 'card' || dto.paymentMethod === 'international_card'
                  ? 'pending_payment'
                  : dto.paymentMethod === 'hamama_pay'
                    ? 'pending_wallet'
                    : null,
          },
        })

        // Story 15-7: Create PolicyAcceptanceLog to record that the policy was displayed
        // to the customer when they placed this order (audit evidence).
        if (policyVersionId) {
          await (tx as any).policyAcceptanceLog.create({
            data: {
              orderId: newOrder.id,
              policyContentId: policyVersionId,
            },
          })
        }

        // Create order items with server-side prices (flash deal prices if active)
        await tx.orderItem.createMany({
          data: dto.items.map((item) => {
            const product = productMap.get(item.productId)!
            const activeDeal = flashDealMap.get(item.productId)
            return {
              orderId: newOrder.id,
              productId: item.productId,
              merchantId: item.merchantId,
              quantity: item.quantity,
              unitPrice: activeDeal ? activeDeal.dealPrice : Number(product.price), // Story 11.5: use deal price if active
              productName: product.name,
              neighborhoodId: dto.neighborhoodId,
            }
          }),
        })

        // Create initial status history entry
        await tx.orderStatusHistory.create({
          data: {
            orderId: newOrder.id,
            fromStatus: null,
            toStatus: 'pending',
            changedBy: customerId,
          },
        })

        // Story 7.3: Mark attribution as discount_applied inside the same transaction
        if (referralApplied && this.referralService) {
          await this.referralService.markDiscountApplied(customerId, newOrder.id, tx)
        }

        // Story 11.4: Deduct loyalty points inside the same transaction
        if (loyaltyApplied && this.loyaltyService) {
          await this.loyaltyService.redeemPoints(customerId, newOrder.id, loyaltyPointsToRedeem, tx)
        }

        // Story 15-2: Create per-merchant delivery fee settlement records (pending).
        // Only created when a delivery fee is actually charged (fee > 0).
        // Uses `as any` cast until prisma generate is run after schema migration.
        if (fee > 0) {
          await (tx as any).merchantDeliverySettlement.createMany({
            data: Array.from(merchantFeeBreakdown.entries()).map(([merchantId, deliveryFeeEgp]) => ({
              merchantId,
              orderId: newOrder.id,
              deliveryFeeEgp,
            })),
            skipDuplicates: true,
          })
        }

        return {
          order: newOrder,
          firstOrder: isFirst,
          deliveryFee: fee,
          totalAmount: total,
          referralDiscountApplied: referralApplied,
          subscriptionDiscountApplied: subApplied,
          subscriptionDiscountEGP: subApplied ? chosenDiscount : 0,
          loyaltyDiscountApplied: loyaltyApplied,
          loyaltyDiscountEGP: loyaltyApplied ? chosenDiscount : 0,
        }
      }),
      // Story 15-1: Retry transient DB errors for Hamama Pay wallet reservation.
      // WALLET_INSUFFICIENT_BALANCE is not transient — do NOT retry it.
      {
        attempts: 3,
        delayMs: 1000,
        exponential: true,
        shouldRetry: (err: unknown) =>
          (err as { code?: string })?.code !== 'WALLET_INSUFFICIENT_BALANCE',
      },
    )

    // 7. Fire push notification for COD + hamama_pay orders (digital Paymob payments notify after webhook confirmation)
    const isPaymobDigitalPayment = dto.paymentMethod === 'vodafone_cash' || dto.paymentMethod === 'instapay'
    if (!isPaymobDigitalPayment) {
      this.sendOrderConfirmation(customerId, order.id, ETA_MINUTES).catch((err) =>
        this.logger.error('Push notification failed', err),
      )
    }

    // Story 14-3: Increment totalOrdersDuringStream for any active live stream (fire-and-forget)
    const merchantIds = Array.from(uniqueMerchants)
    if (merchantIds.length > 0) {
      this.prisma.liveStreamSession.updateMany({
        where: { merchantId: { in: merchantIds }, status: 'live' },
        data: { totalOrdersDuringStream: { increment: 1 } },
      }).catch((err) => this.logger.error('Stream order count update failed', err))
    }

    // 8. Alert merchants — Story 5.3 AC1, AC5
    this.notifyMerchantNewOrder(
      order.id,
      dto.neighborhoodId,
      Array.from(uniqueMerchants),
      dto.items.length,
      totalAmount,
    ).catch((err) => this.logger.error('Merchant new-order alert failed', err))

    return {
      orderId: order.id,
      status: 'pending',
      paymentMethod: dto.paymentMethod as CreateOrderResponse['paymentMethod'],
      totalAmount,
      deliveryFee,
      estimatedDeliveryMinutes: ETA_MINUTES,
      firstOrderCouponApplied: firstOrder,
      referralDiscountApplied,
      referralDiscountEGP: referralDiscountApplied ? referralDiscountAmount : 0,
      subscriptionDiscountApplied,
      subscriptionDiscountEGP,
      loyaltyDiscountApplied,
      loyaltyDiscountEGP,
      loyaltyPointsRedeemed: loyaltyDiscountApplied ? loyaltyPointsToRedeem : 0,
      flashDealAppliedProductIds,   // Story 11.5: products that got flash deal price
      flashDealExpiredProductIds,   // Story 11.5: products whose deal expired before checkout
      cashAmountDue: dto.paymentMethod === 'cash_on_delivery' ? totalAmount : null,
    }
  }

  /**
   * Check if this is the customer's first order (excluding cancelled).
   * Used for first-order coupon auto-apply.
   */
  async isFirstOrder(customerId: string): Promise<boolean> {
    const count = await this.prisma.order.count({
      where: {
        customerId,
        status: { not: 'cancelled' },
      },
    })
    return count === 0
  }

  /**
   * Send order confirmation push notification.
   * Fire-and-forget — failures are logged, never thrown.
   */
  private async sendOrderConfirmation(
    customerId: string,
    orderId: string,
    etaMinutes: { min: number; max: number },
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: customerId },
      select: { fcmToken: true },
    })

    await this.fcmService.sendToToken(
      user?.fcmToken,
      'تم تأكيد طلبك',
      `التوصيل المتوقع ${etaMinutes.min}–${etaMinutes.max} دقيقة`,
    )
  }

  // ─── Story 4.2: Cash on Delivery ────────────────────────────────────────────

  /**
   * Confirm cash delivery — driver records cash collection.
   *
   * CRITICAL:
   * - Only COD orders (payment_method = 'cash_on_delivery') can use this endpoint.
   * - Wraps status update + cash recording in a single transaction.
   * - Flags discrepancies when collected amount differs from due amount.
   */
  async confirmCashDelivery(
    orderId: string,
    driverId: string,
    dto: ConfirmCashDeliveryDto,
  ): Promise<ConfirmCashDeliveryResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    })

    if (!order) {
      throw new NotFoundException({
        message: 'Order not found',
        code: 'ORDER_NOT_FOUND',
      })
    }

    // Security: verify driver is assigned to this order
    if (order.driverId !== driverId) {
      throw new BadRequestException({
        message: 'You are not assigned to this order',
        code: 'NOT_ASSIGNED_DRIVER',
      })
    }

    if (order.paymentMethod !== 'cash_on_delivery') {
      throw new BadRequestException({
        message: 'This endpoint is only for cash on delivery orders',
        code: 'NOT_COD_ORDER',
      })
    }

    if (order.status === 'delivered') {
      throw new BadRequestException({
        message: 'Order has already been delivered',
        code: 'ORDER_ALREADY_DELIVERED',
      })
    }

    if (order.status === 'cancelled') {
      throw new BadRequestException({
        message: 'Cannot deliver a cancelled order',
        code: 'ORDER_CANCELLED',
      })
    }

    const totalDue = Number(order.totalAmount)
    const cashDiscrepancy = Math.abs(dto.cashCollectedAmount - totalDue) > 0.01

    // Wrap in transaction: update order + insert status history
    await this.prisma.$transaction(async (tx) => {
      // Story 7.4: detect first delivered order before committing status change
      const priorDeliveredCount = await tx.order.count({
        where: { customerId: order.customerId, status: 'delivered' },
      })
      const isFirstDelivered = priorDeliveredCount === 0

      await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'delivered',
          paymentStatus: 'cash_collected',
          cashCollectedAmount: dto.cashCollectedAmount,
          cashCollectedAt: new Date(),
          cashCollectedByDriverId: driverId,
          ...(isFirstDelivered ? { isFirstDelivered: true } : {}),
        },
      })

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus: 'delivered',
          changedBy: driverId,
        },
      })

      // Story 7.4: issue second-order coupon exactly once
      if (isFirstDelivered) {
        await tx.customerCoupon.upsert({
          where: { customerId: order.customerId },
          create: {
            customerId: order.customerId,
            type: 'second_order_delight',
            discountEGP: 20,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
          },
          update: {}, // idempotent: do nothing if already exists
        })
      }
    })

    // Fire Socket.IO + FCM notification to customer (async, fire-and-forget)
    void (async () => {
      try {
        const customer = await this.prisma.user.findUnique({
          where: { id: order.customerId },
          select: { fcmToken: true },
        })
        await this.notifyOrderStatusChanged(
          orderId,
          order.status as OrderStatus,
          'delivered',
          order.neighborhoodId ?? '',
          customer?.fcmToken,
        )
      } catch (err) {
        this.logger.error('Delivery notification failed', err)
      }
    })()

    // Story 11.4: Credit loyalty points for this delivery (fire-and-forget)
    if (this.loyaltyService) {
      const netPaidSubtotal = Number(order.totalAmount) - Number(order.deliveryFee)
      this.loyaltyService.creditPoints(order.customerId, orderId, netPaidSubtotal).catch((err) =>
        this.logger.error('Loyalty credit failed for COD order', err),
      )
    }

    // Story 14-2: Evaluate driver gamification challenges (fire-and-forget)
    if (this.gamificationService && order.driverId) {
      this.gamificationService
        .evaluateChallenges(order.driverId, orderId)
        .catch((err) => this.logger.error('Gamification challenge evaluation failed', err))
    }

    return {
      orderId,
      status: 'delivered',
      paymentStatus: 'cash_collected',
      cashCollectedAmount: dto.cashCollectedAmount,
      cashDiscrepancy,
    }
  }

  /**
   * Get order detail with COD cash collection info.
   * Story 7.4: Also returns firstOrderDelight when eligible.
   * Used by customer app for order tracking/detail screen.
   */
  async getOrderDetail(orderId: string, userId: string): Promise<OrderDetailResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            merchant: true,
          },
        },
      },
    })

    if (!order) {
      throw new NotFoundException({
        message: 'Order not found',
        code: 'ORDER_NOT_FOUND',
      })
    }

    // Security: verify ownership (customer or assigned driver)
    if (order.customerId !== userId && order.driverId !== userId) {
      throw new NotFoundException({
        message: 'Order not found',
        code: 'ORDER_NOT_FOUND',
      })
    }

    const isCod = order.paymentMethod === 'cash_on_delivery'

    // Story 7.4: include firstOrderDelight when this is the first delivered order
    // and the customer has not yet acknowledged the animation.
    let firstOrderDelight: OrderDetailResponse['firstOrderDelight'] = undefined
    if (order.isFirstDelivered && order.status === 'delivered') {
      const [user, coupon] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: order.customerId },
          select: { hasSeenFirstOrderDelight: true },
        }),
        this.prisma.customerCoupon.findUnique({
          where: { customerId: order.customerId },
          select: { discountEGP: true, expiresAt: true },
        }),
      ])
      if (user && !user.hasSeenFirstOrderDelight && coupon) {
        firstOrderDelight = {
          eligible: true,
          coupon: {
            discountEGP: Number(coupon.discountEGP),
            expiresAt: coupon.expiresAt?.toISOString() ?? null,
          },
        }
      }
    }

    return {
      id: order.id,
      status: order.status as OrderDetailResponse['status'],
      paymentMethod: order.paymentMethod as OrderDetailResponse['paymentMethod'],
      totalAmount: Number(order.totalAmount),
      deliveryFee: Number(order.deliveryFee),
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      items: order.items.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        merchantId: item.merchantId,
        merchantName: item.merchant.name,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
      })),
      cashCollection: {
        required: isCod,
        amountDue: isCod ? Number(order.totalAmount) : 0,
      },
      ...(firstOrderDelight ? { firstOrderDelight } : {}),
    }
  }

  // ─── Story 4.3: Digital Payments ────────────────────────────────────────────

  /**
   * Confirm digital payment — called by PaymentsService after successful webhook.
   * Updates paymentStatus to 'payment_confirmed' and stores Paymob transaction ID.
   * Runs in a single transaction and sends push notification.
   */
  async confirmDigitalPayment(
    orderId: string,
    paymobTransactionId: string,
  ): Promise<void> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } })
    if (!order) return

    await this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: {
          paymentStatus: 'payment_confirmed',
          paymobTransactionId,
        },
      })

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: 'pending',
          toStatus: 'pending',
          changedBy: 'system',
        },
      })
    })

    this.sendOrderConfirmation(order.customerId, orderId, ETA_MINUTES).catch((err) =>
      this.logger.error('Digital payment confirmation notification failed', err),
    )
  }

  /**
   * Fail digital payment — sets order status to payment_failed (not cancelled).
   * Story 15-1: payment_failed is a distinct recoverable state; cancelled = customer action.
   * Called by PaymentsService after all payment retries exhausted.
   */
  async failDigitalPayment(orderId: string): Promise<void> {
    await this.failPayment(orderId, 'paymob')
  }

  /**
   * Story 15-1: Fail payment after all retry attempts exhausted.
   *
   * - Sets order.status = 'payment_failed' (distinct from 'cancelled')
   * - Emits order:payment_failed Socket.IO event (stub — logs only)
   * - Sends push notification to customer: "لم يتم تأكيد الدفع — يرجى المحاولة مرة أخرى"
   */
  async failPayment(orderId: string, paymentMethod: string): Promise<void> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, customerId: true, status: true },
    })

    if (!order) {
      this.logger.warn(`failPayment: order ${orderId} not found`)
      return
    }

    if (order.status === 'payment_failed' || order.status === 'cancelled') {
      this.logger.log(`failPayment: order ${orderId} already in terminal status ${order.status} — no-op`)
      return
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: {
          paymentStatus: 'payment_failed',
          status: 'payment_failed',
        },
      })

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus: 'payment_failed',
          changedBy: 'system',
        },
      })
    })

    // Emit Socket.IO event (stub — logs until Socket.IO packages are installed)
    this.ordersGateway?.emitPaymentFailed(orderId, order.customerId)

    // Push notification: inform customer of payment failure
    const user = await this.prisma.user.findUnique({
      where: { id: order.customerId },
      select: { fcmToken: true },
    })
    this.fcmService
      .sendToToken(user?.fcmToken, 'فشل الدفع ❌', 'لم يتم تأكيد الدفع — يرجى المحاولة مرة أخرى')
      .catch((err) => this.logger.error('Payment failed push notification failed', err))

    this.logger.error(
      `[payment-retry] Payment failed for order ${orderId} (method=${paymentMethod}) — all retries exhausted`,
    )
  }

  /**
   * Send delivery completion push notification.
   * Fire-and-forget — failures are logged, never thrown.
   */
  private async sendDeliveryNotification(
    customerId: string,
    orderId: string,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: customerId },
      select: { fcmToken: true },
    })

    await this.fcmService.sendToToken(
      user?.fcmToken,
      'طلبك وصل! 🎉',
      'تم توصيل طلبك بنجاح — نتمنى تكون راضي!',
    )
  }

  // ─── Story 4.5: Real-Time Order Tracking ────────────────────────────────────

  /**
   * Get live tracking state for an order.
   * Security: validates order ownership before returning tracking data.
   * Story 4.5 AC3.
   */
  async getOrderTracking(
    orderId: string,
    customerId: string,
  ): Promise<OrderTrackingResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        customerId: true,
        neighborhoodId: true,
        updatedAt: true,
        driverId: true,
        driver: {
          select: {
            id: true,
            firstName: true,
            profilePhotoUrl: true,
            vehicleDescription: true,
            avgRating: true,
            tier: true,
          },
        },
      },
    })

    if (!order || order.customerId !== customerId) {
      throw new NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' })
    }

    let driverIdentity: CustomerDriverIdentityCard | null = null
    if (order.driver) {
      const { id, firstName, profilePhotoUrl, vehicleDescription, avgRating, tier } = order.driver
      const tierLabel =
        tier === 'vip' ? 'سائق VIP' : tier === 'star' ? 'سائق نجمة' : ''
      driverIdentity = {
        driverId: id,
        firstName: firstName ?? '',
        photoUrl: profilePhotoUrl ?? null,
        vehicleDescription: vehicleDescription ?? null,
        rating: avgRating !== null && avgRating !== undefined ? Number(avgRating) : null,
        tier: tier as import('@hamama/shared-types').DriverTier,
        badge:
          tier !== 'standard'
            ? { tier: tier as import('@hamama/shared-types').DriverTier, label: tierLabel, isVisible: true }
            : null,
      }
    }

    return {
      orderId: order.id,
      status: order.status as OrderStatus,
      etaMin: ETA_MINUTES.min,
      etaMax: ETA_MINUTES.max,
      updatedAt: order.updatedAt.toISOString(),
      neighborhoodId: order.neighborhoodId,
      driverIdentity,
    }
  }

  /**
   * Returns masked phone display and fallback info for calling the assigned driver.
   * Story 7.1 AC2 — never exposes driver's real phone number to the customer app.
   *
   * For MVP the platform does not run a VoIP relay, so fallback=true is always
   * returned. The maskedDisplay is shown in the UI for reassurance only.
   */
  async getCallDriverInfo(orderId: string, customerId: string): Promise<CallDriverResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        customerId: true,
        status: true,
        driver: {
          select: {
            user: { select: { phone: true } },
          },
        },
      },
    })

    if (!order || order.customerId !== customerId) {
      throw new NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' })
    }

    if (!order.driver) {
      throw new BadRequestException({ message: 'No driver assigned yet', code: 'NO_DRIVER_ASSIGNED' })
    }

    const phone = order.driver.user.phone
    const maskedDisplay = maskDriverPhone(phone)
    return {
      maskedDisplay,
      fallback: true,
      fallbackNote: 'الاتصال المباشر غير متاح حالياً. تواصل مع الدعم للتواصل مع السائق.',
    }
  }

  /**
   * Alert merchants about a new order via Socket.IO stub + FCM push notification.
   * Enqueues a delayed timeout job to auto-cancel the order if not accepted.
   * Story 5.3 AC1, AC2, AC5.
   *
   * @param orderId       - New order ID
   * @param neighborhoodId - For multi-tenancy context
   * @param merchantIds   - All unique merchant IDs in the order
   * @param itemCount     - Total item count in the order
   * @param totalAmount   - Order total
   */
  private async notifyMerchantNewOrder(
    orderId: string,
    neighborhoodId: string,
    merchantIds: string[],
    itemCount: number,
    totalAmount: number,
  ): Promise<void> {
    const createdAt = new Date()
    const expiresAt = new Date(createdAt.getTime() + ORDER_ACCEPTANCE_TIMEOUT_MS)

    for (const merchantId of merchantIds) {
      // Resolve merchant user for FCM token + customer first name
      const merchantWithUser = await this.prisma.merchant.findUnique({
        where: { id: merchantId },
        include: { user: { select: { fcmToken: true } } },
      })

      if (!merchantWithUser) continue

      // Build the Socket.IO event shape (stub — will broadcast when WS packages installed)
      const event: MerchantNewOrderEvent = {
        eventId: crypto.randomUUID(),
        timestamp: createdAt.toISOString(),
        neighborhoodId,
        orderId,
        merchantId,
        customerFirstName: '',  // resolved on mobile from order detail endpoint
        itemCount,
        totalAmount,
        expiresAt: expiresAt.toISOString(),
      }

      this.ordersGateway?.emitMerchantNewOrder(event)

      // FCM — send with data payload so NotificationPayloadHandler can route accept action
      // Story 5.3 AC1, AC2: high-priority FCM ensures silent-mode delivery via alarm channel
      await this.fcmService.sendToToken(
        merchantWithUser.user?.fcmToken,
        'أوردر جديد! 🔔',
        `${itemCount} منتج — LE ${totalAmount.toFixed(2)}`,
        {
          type: 'merchant_new_order',
          orderId,
          merchantId,
          itemCount: String(itemCount),
          totalAmount: String(totalAmount),
          expiresAt: expiresAt.toISOString(),
        },
      )
    }

    // Enqueue auto-cancel job with 3-minute delay — Story 5.3 AC5
    if (this.orderTimeoutQueue && !areLocalQueuesDisabled()) {
      await this.orderTimeoutQueue.add(
        'cancel-if-not-accepted',
        { orderId },
        { delay: ORDER_ACCEPTANCE_TIMEOUT_MS, removeOnComplete: true, removeOnFail: false },
      )
      this.logger.log(`Order timeout job enqueued for orderId=${orderId} (delay: ${ORDER_ACCEPTANCE_TIMEOUT_MS}ms)`)
    } else if (areLocalQueuesDisabled()) {
      this.logger.warn(`LOCAL_DISABLE_QUEUES=true: order timeout job skipped for orderId=${orderId}`)
    }
  }

  /**
   * Fires Socket.IO status event + FCM push notification on status transitions.
   * Story 4.5 AC5, AC6.
   */
  private async notifyOrderStatusChanged(
    orderId: string,
    fromStatus: OrderStatus,
    toStatus: OrderStatus,
    neighborhoodId: string,
    customerFcmToken: string | null | undefined,
  ): Promise<void> {
    this.ordersGateway?.emitStatusChanged(orderId, fromStatus, toStatus, neighborhoodId)

    const FCM_MESSAGES: Partial<Record<OrderStatus, { title: string; body: string }>> = {
      accepted:  { title: 'حمامة 🕊️', body: 'التاجر قبل أوردرك! بيتحضر دلوقتي' },
      ready:     { title: 'حمامة 🕊️', body: 'الأوردر جاهز — السائق في الطريق' },
      picked_up: { title: 'حمامة 🕊️', body: 'السائق اتشال أوردرك وفي الطريق ليك!' },
      delivered: { title: 'وصل أوردرك! 🎉', body: 'استلّم أوردرك وقيّم تجربتك' },
    }

    const msg = FCM_MESSAGES[toStatus]
    if (msg && customerFcmToken) {
      await this.fcmService.sendToToken(
        customerFcmToken,
        msg.title,
        msg.body,
        { type: 'order_status_changed', orderId },
      )
    }
  }

  // ─── Story 4.4: Order Cancellation ──────────────────────────────────────────

  /**
   * Cancel a pending order on behalf of the customer.
   *
   * Guards:
   * - Ownership: order.customerId must match customerId (returns 404 if mismatch)
   * - Status: only 'pending' orders can be cancelled (returns 409 if not)
   *
   * Payment handling:
   * - COD: paymentStatus → 'cancelled' (no money collected)
   * - Digital (pending_payment | paid): paymentStatus → 'refund_pending' + logger.warn for ops team
   *
   * Transaction guarantees atomic: order.update + orderStatusHistory.create.
   */
  async cancelOrder(orderId: string, customerId: string): Promise<CancelOrderResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        customerId: true,
        paymentMethod: true,
        paymentStatus: true,
        neighborhoodId: true,
        walletReservationRef: true,
      },
    })

    if (!order || order.customerId !== customerId) {
      throw new NotFoundException({
        message: 'Order not found',
        code: 'ORDER_NOT_FOUND',
      })
    }

    if (order.status !== 'pending') {
      throw new ConflictException({
        message: 'Order cannot be cancelled',
        code: 'ORDER_NOT_CANCELLABLE',
      })
    }

    const isDigital = order.paymentMethod === 'vodafone_cash' || order.paymentMethod === 'instapay'
    const isHamamaPay = order.paymentMethod === 'hamama_pay'
    const newPaymentStatus = isDigital ? 'refund_pending' : isHamamaPay ? 'wallet_refunded' : 'cancelled'

    await this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: { status: 'cancelled', paymentStatus: newPaymentStatus },
      })

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: 'pending',
          toStatus: 'cancelled',
          changedBy: customerId,
        },
      })
    })

    if (isDigital) {
      this.logger.warn('Digital payment void required', {
        orderId,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        customerId,
      })
    }

    // Story 12.6: Release wallet reservation on cancellation (idempotent)
    if (isHamamaPay && order.walletReservationRef && this.walletService) {
      this.walletService
        .release(order.walletReservationRef, 'استرداد الطلب الملغي', orderId)
        .catch((err) => this.logger.error('Wallet release failed on order cancellation', err))
    }

    const customer = await this.prisma.user.findUnique({
      where: { id: customerId },
      select: { fcmToken: true },
    })
    await this.notifyOrderStatusChanged(
      orderId,
      'pending',
      'cancelled',
      order.neighborhoodId ?? '',
      customer?.fcmToken,
    )

    return { orderId, status: 'cancelled' }
  }

  // ─── Story 6.1: Driver Assignment & Multi-Stop Route Display ────────────────

  /**
   * Assign a driver to an order, build the pickup route, and dispatch via Socket.IO.
   *
   * AC1, AC3: Validates driver eligibility, assigns driver, opens route screen.
   * AC4: Builds ordered merchant pickup stops (≤ 3 merchants).
   * AC6: Designed for fan-out to 50 concurrent driver sessions without dropped events.
   *
   * Guards:
   * - Driver must be `available`.
   * - Driver must be verified (isVerified = true).
   * - Driver neighborhood must match the order's neighborhood.
   * - Order must be in `ready` status.
   */
  async assignDriver(
    orderId: string,
    driverUserId: string,
  ): Promise<AssignDriverResponse> {
    // 1. Fetch driver profile
    const driver = await this.prisma.driver.findUnique({
      where: { userId: driverUserId },
      include: { user: { select: { accountStatus: true } } },
    })

    if (!driver) {
      throw new NotFoundException({
        message: 'Driver profile not found',
        code: 'DRIVER_NOT_FOUND',
      })
    }

    if (!driver.isVerified) {
      throw new BadRequestException({
        message: 'Driver identity not yet verified',
        code: 'DRIVER_NOT_VERIFIED',
      })
    }

    // 2. Fetch order with items + merchant GPS + customer senior flag
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            merchant: true,
          },
          distinct: ['merchantId'],
        },
        customer: {
          select: { isSenior: true },
        },
      },
    })

    if (!order) {
      throw new NotFoundException({
        message: 'Order not found',
        code: 'ORDER_NOT_FOUND',
      })
    }

    if (order.status !== 'ready') {
      throw new BadRequestException({
        message: 'Order is not ready for pickup',
        code: 'ORDER_NOT_READY',
      })
    }

    if (order.driverId) {
      throw new ConflictException({
        message: 'Order already has an assigned driver',
        code: 'DRIVER_ALREADY_ASSIGNED',
      })
    }

    // 3. Validate zone eligibility — driver must be in the same neighborhood
    if (driver.neighborhoodId !== order.neighborhoodId) {
      throw new BadRequestException({
        message: 'Driver is not in the order neighborhood',
        code: 'DRIVER_ZONE_MISMATCH',
      })
    }

    // 3.5. Story 7.5 AC3: Hard eligibility filter for senior customers.
    //      isVerified is already validated above. Here we additionally require avgRating >= 4.9.
    //      This is a HARD backend block — cannot be overridden client-side.
    if (order.customer?.isSenior) {
      const driverRating = driver.avgRating !== null ? Number(driver.avgRating) : null
      if (driverRating === null || driverRating < 4.9) {
        throw new BadRequestException({
          message: 'Driver does not meet senior-customer eligibility (avgRating < 4.9)',
          code: 'DRIVER_NOT_ELIGIBLE_FOR_SENIOR',
        })
      }
    }

    // 4. Assign driver — order stays in 'ready' until all stops confirmed (Story 6.2)
    await this.prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: { driverId: driver.id },
      })
    })

    // 5. Build ordered pickup stops (deduplicated merchants)
    const merchantItems = new Map<string, { merchant: { id: string; name: string; gpsLocation: unknown }; count: number }>()
    for (const item of order.items) {
      const existing = merchantItems.get(item.merchantId)
      if (existing) {
        existing.count += item.quantity
      } else {
        merchantItems.set(item.merchantId, { merchant: item.merchant, count: item.quantity })
      }
    }

    // Fetch merchant GPS coordinates via raw SQL (PostGIS Unsupported type workaround)
    const merchantIds = Array.from(merchantItems.keys())
    let geoRows: Array<{ id: string; lat: number | null; lng: number | null }> = []
    try {
      geoRows = await this.prisma.$queryRaw<Array<{ id: string; lat: number | null; lng: number | null }>>`
        SELECT id,
               ST_Y(gps_location::geometry) AS lat,
               ST_X(gps_location::geometry) AS lng
        FROM merchants
        WHERE id = ANY(${merchantIds}::uuid[])
      `
    } catch (err) {
      const errorDetails = `${(err as { code?: string }).code ?? ''} ${(err as { meta?: { code?: string; message?: string } }).meta?.code ?? ''} ${(err as Error).message ?? ''}`
      if (process.env['LOCAL_AUTH_MODE'] === 'mock' && /42704|geometry|ST_Y|ST_X/.test(errorDetails)) {
        this.logger.warn('LOCAL_AUTH_MODE=mock: PostGIS is unavailable; driver route GPS coordinates omitted')
      } else {
        throw err
      }
    }
    const geoMap = new Map(geoRows.map((r) => [r.id, { lat: r.lat, lng: r.lng }]))

    // Sequence stops in insertion order (≤ 3 guaranteed by MAX_MERCHANTS rule on order creation)
    const stops: DriverStop[] = Array.from(merchantItems.entries()).map(([merchantId, { merchant, count }], index) => {
      const geo = geoMap.get(merchantId)
      return {
        stopOrder: index + 1,
        merchantId,
        merchantName: merchant.name,
        itemCount: count,
        distanceKm: 0, // approximate — future story can compute from driver GPS
        lat: geo?.lat ?? null,
        lng: geo?.lng ?? null,
        pickupStatus: 'pending' as const, // Story 6.2
      }
    })

    // Create OrderPickupStop records for per-stop tracking (Story 6.2)
    await this.prisma.orderPickupStop.createMany({
      data: stops.map((stop) => ({
        orderId,
        merchantId: stop.merchantId,
        stopOrder: stop.stopOrder,
        neighborhoodId: order.neighborhoodId,
      })),
      skipDuplicates: true,
    })

    const route: DriverRoute = {
      orderId,
      stops,
      neighborhoodId: order.neighborhoodId,
      estimatedEarningsEGP: Number(order.deliveryFee),
      // Story 7.5 AC4: show care note on driver delivery card for senior customers
      ...(order.customer?.isSenior
        ? { seniorNote: 'عميل كبير سن - اطرق الباب بهدوء' }
        : {}),
    }

    // 6. Dispatch driver:new_assignment event (Socket.IO stub — see OrdersGateway)
    const assignmentEvent: DriverAssignmentEvent = {
      eventId: `assign-${orderId}-${driver.id}`,
      timestamp: new Date().toISOString(),
      neighborhoodId: order.neighborhoodId,
      orderId,
      driverId: driver.id,
      merchantNames: stops.map((s) => s.merchantName),
      estimatedEarningsEGP: Number(order.deliveryFee),
      route,
      expiresAt: new Date(Date.now() + ORDER_ACCEPTANCE_TIMEOUT_MS).toISOString(),
    }

    this.ordersGateway?.emitDriverNewAssignment(assignmentEvent)

    this.logger.log(`Driver ${driver.id} assigned to order ${orderId} — ${stops.length} stop(s)`)

    return { orderId, driverId: driver.id, route }
  }

  // ─── Story 6.2: Per-Merchant Pickup Confirmation ─────────────────────────────

  /**
   * Confirm a single merchant pickup stop.
   *
   * AC1, AC2: marks one stop as picked_up without affecting other stops.
   * AC3: when all stops are confirmed, transitions order status to `picked_up`.
   * AC4: notifies customer (طلبك في الطريق إليك) and removes merchant from active queue.
   *
   * Guards:
   * - Driver must be assigned to the order (driverId matches).
   * - Order must be in `ready` status (driver assigned but not yet fully picked up).
   * - The pickup stop must exist and not already be confirmed.
   */
  async confirmMerchantPickup(
    orderId: string,
    driverUserId: string,
    merchantId: string,
  ): Promise<PickupConfirmationResponse> {
    // 1. Fetch order with driver info
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        driverId: true,
        customerId: true,
        neighborhoodId: true,
        driver: { select: { id: true, userId: true } },
      },
    })

    if (!order) {
      throw new NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' })
    }

    // Security: only the assigned driver can confirm pickups
    if (!order.driver || order.driver.userId !== driverUserId) {
      throw new BadRequestException({
        message: 'You are not assigned to this order',
        code: 'NOT_ASSIGNED_DRIVER',
      })
    }

    // Order must still be in `ready` (driver assigned but pickups not all done)
    if (order.status !== 'ready') {
      throw new BadRequestException({
        message: 'Order is not in a valid state for pickup confirmation',
        code: 'ORDER_NOT_READY',
      })
    }

    // 2. Fetch the specific pickup stop
    const stop = await this.prisma.orderPickupStop.findUnique({
      where: { uq_order_pickup_stop: { orderId, merchantId } },
    })

    if (!stop) {
      throw new NotFoundException({
        message: 'Pickup stop not found for this merchant',
        code: 'PICKUP_STOP_NOT_FOUND',
      })
    }

    if (stop.pickedUpAt !== null) {
      throw new ConflictException({
        message: 'This stop has already been confirmed',
        code: 'STOP_ALREADY_CONFIRMED',
      })
    }

    // 3. Mark the stop as picked up
    const pickedUpAt = new Date()
    await this.prisma.orderPickupStop.update({
      where: { id: stop.id },
      data: { pickedUpAt },
    })

    // 4. Check if all stops are now confirmed
    const remainingStops = await this.prisma.orderPickupStop.count({
      where: { orderId, pickedUpAt: null },
    })

    let orderStatus: 'ready' | 'picked_up' = 'ready'

    if (remainingStops === 0) {
      // All stops confirmed — transition order to picked_up
      await this.prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: orderId },
          data: { status: 'picked_up' },
        })

        await tx.orderStatusHistory.create({
          data: {
            orderId,
            fromStatus: 'ready',
            toStatus: 'picked_up',
            changedBy: driverUserId,
          },
        })
      })

      orderStatus = 'picked_up'

      // Notify customer: طلبك في الطريق إليك
      void (async () => {
        try {
          const customer = await this.prisma.user.findUnique({
            where: { id: order.customerId },
            select: { fcmToken: true },
          })
          await this.notifyOrderStatusChanged(
            orderId,
            'ready',
            'picked_up',
            order.neighborhoodId ?? '',
            customer?.fcmToken,
          )
        } catch (err) {
          this.logger.error('Pickup notification to customer failed', err)
        }
      })()
    }

    // 5. Emit pickup stop event via Socket.IO stub
    const pickupEvent: PickupStopUpdatedEvent = {
      eventId: `pickup-${orderId}-${merchantId}-${Date.now()}`,
      timestamp: pickedUpAt.toISOString(),
      neighborhoodId: order.neighborhoodId ?? '',
      orderId,
      merchantId,
      stopOrder: stop.stopOrder,
      remainingStops,
      pickedUpAt: pickedUpAt.toISOString(),
      orderFullyPickedUp: remainingStops === 0,
    }
    this.ordersGateway?.emitPickupStopUpdated(pickupEvent)

    this.logger.log(
      `Pickup confirmed: orderId=${orderId} merchantId=${merchantId} remaining=${remainingStops}`,
    )

    return {
      orderId,
      merchantId,
      stopOrder: stop.stopOrder,
      pickedUpAt: pickedUpAt.toISOString(),
      remainingStops,
      orderStatus,
    }
  }

  // ─── Story 6.3: Delivery Photo Confirmation ─────────────────────────────────

  /**
   * Confirm delivery by uploading a photo proof.
   *
   * AC1/AC6: Photo upload is required; if upload fails the order stays in picked_up.
   * AC2: Persists photo path + transitions order → delivered in a single transaction.
   * AC3: Customer receives delivery FCM notification after successful commit.
   * AC5: Senior/remote-recipient notification is deferred to Story 7.5 (User.isSenior
   *       and trustedPhone fields not yet in schema).
   *
   * Security:
   * - Validates the requesting driver is the one assigned to the order.
   * - Validates the order is in 'picked_up' status.
   * - Photo stored at private path 'orders/{orderId}/delivery-photo.jpg'.
   * - Raw storage path is never exposed to drivers or customers; signed URLs
   *   are only generated for admin access via getAdminDeliveryPhoto().
   */
  async deliverOrder(
    orderId: string,
    driverUserId: string,
    photoBuffer: Buffer,
    photoMimeType: string,
  ): Promise<DeliveryConfirmationResponse> {
    // 1. Fetch order
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    })

    if (!order) {
      throw new NotFoundException({
        message: 'الطلب مش موجود',
        code: 'ORDER_NOT_FOUND',
      })
    }

    // 2. Resolve driver record from Firebase UID
    const driver = await this.prisma.driver.findUnique({
      where: { userId: driverUserId },
    })

    if (!driver) {
      throw new BadRequestException({
        message: 'بيانات السائق مش موجودة',
        code: 'DRIVER_NOT_FOUND',
      })
    }

    // 3. Validate this driver is assigned to the order
    if (order.driverId !== driver.id) {
      throw new BadRequestException({
        message: 'مش بتاعك الطلب ده',
        code: 'NOT_ASSIGNED_DRIVER',
      })
    }

    // 4. Validate order status is picked_up (all pickups confirmed)
    if (order.status !== 'picked_up') {
      throw new BadRequestException({
        message: 'الطلب مش في الحالة المناسبة للتسليم',
        code: 'INVALID_ORDER_STATUS',
        details: { currentStatus: order.status, requiredStatus: 'picked_up' },
      })
    }

    // 5. Upload photo to private storage BEFORE transaction.
    //    If this throws, the order stays in picked_up and the driver sees a retry option.
    const storagePath = `orders/${orderId}/delivery-photo.jpg`
    await this.storageService!.uploadFile(photoBuffer, photoMimeType, storagePath)

    // 6. Persist photo path + transition to delivered atomically
    const deliveredAt = new Date()
    await this.prisma.$transaction(async (tx) => {
      // Story 7.4: detect first delivered order before committing status change
      const priorDeliveredCount = await tx.order.count({
        where: { customerId: order.customerId, status: 'delivered' },
      })
      const isFirstDelivered = priorDeliveredCount === 0

      await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'delivered',
          deliveryPhotoUrl: storagePath,
          ...(isFirstDelivered ? { isFirstDelivered: true } : {}),
        },
      })

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: 'picked_up',
          toStatus: 'delivered',
          changedBy: driver.id,
        },
      })

      // Story 7.4: issue second-order coupon exactly once (UNIQUE on customerId prevents duplicates)
      if (isFirstDelivered) {
        await tx.customerCoupon.upsert({
          where: { customerId: order.customerId },
          create: {
            customerId: order.customerId,
            type: 'second_order_delight',
            discountEGP: 20,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
          },
          update: {}, // idempotent: do nothing if already exists
        })
      }
    })

    this.logger.log(`Order delivered: orderId=${orderId} driverId=${driver.id}`)

    // Story 7.3: Credit referral reward if this order was a referral discount order
    if (this.referralService) {
      this.referralService
        .maybeCrediteReferralReward(orderId)
        .catch((err) => this.logger.error('Referral reward credit failed', err))
    }

    // Story 11.4: Credit loyalty points for this digital-payment delivery (fire-and-forget)
    if (this.loyaltyService) {
      const netPaidSubtotal = Number(order.totalAmount) - Number(order.deliveryFee)
      this.loyaltyService.creditPoints(order.customerId, orderId, netPaidSubtotal).catch((err) =>
        this.logger.error('Loyalty credit failed for delivered order', err),
      )
    }

    // Story 14-2: Evaluate driver gamification challenges (fire-and-forget)
    if (this.gamificationService && order.driverId) {
      this.gamificationService
        .evaluateChallenges(order.driverId, orderId)
        .catch((err) => this.logger.error('Gamification challenge evaluation failed', err))
    }

    // 7. Notify customer (fire-and-forget; must not block response)
    void (async () => {
      try {
        const customer = await this.prisma.user.findUnique({
          where: { id: order.customerId },
          select: { fcmToken: true, isSenior: true, trustedContactPhone: true, phone: true },
        })
        await this.notifyOrderStatusChanged(
          orderId,
          'picked_up',
          'delivered',
          order.neighborhoodId ?? '',
          customer?.fcmToken,
        )

        // Story 7.5 AC5: notify trusted family contact after confirmed delivery
        if (customer?.isSenior && customer.trustedContactPhone && this.smsService) {
          // Resolve merchant name (first stop) for context — best-effort, non-blocking
          const firstItem = await this.prisma.orderItem.findFirst({
            where: { orderId },
            select: { merchant: { select: { name: true } } },
          })
          const merchantName = firstItem?.merchant?.name ?? 'البائع'
          this.smsService
            .sendTrustedContactNotification(customer.trustedContactPhone, {
              customerName: customer.phone,
              merchantName,
              orderId,
            })
            .catch((err) => this.logger.error('Trusted contact SMS failed', err))
        }
      } catch (err) {
        this.logger.error('Delivery notification to customer failed', err)
      }
    })()

    return {
      orderId,
      status: 'delivered',
      deliveredAt: deliveredAt.toISOString(),
    }
  }

  /**
   * Return a time-limited signed URL for the delivery photo of a given order.
   * Only accessible to admins (AdminGuard enforced at the controller layer).
   *
   * AC4: Admins can view proof-of-delivery through an access-controlled URL.
   */
  async getAdminDeliveryPhoto(orderId: string): Promise<AdminDeliveryPhotoResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, deliveryPhotoUrl: true },
    })

    if (!order) {
      throw new NotFoundException({
        message: 'الطلب مش موجود',
        code: 'ORDER_NOT_FOUND',
      })
    }

    if (!order.deliveryPhotoUrl) {
      return { orderId, signedUrl: null, expiresAt: null }
    }

    const signedUrl = await this.storageService!.getSignedUrl(order.deliveryPhotoUrl, 60)
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString()

    return { orderId, signedUrl, expiresAt }
  }

  /**
   * POST /api/v1/orders/:orderId/rate
   * Customer submits a one-tap emoji rating after delivery.
   *
   * Story 7.2 AC2: One-tap submit — saves rating, returns updated driver metrics.
   * Story 7.2 AC4: Persists rating then updates driver rolling average and ratedDeliveryCount.
   * Story 7.2 AC5: `review` is optional; never required.
   *
   * Security guardrails:
   *   - Order must belong to the requesting customer (ownership check).
   *   - Order must be in `delivered` status.
   *   - Only one rating per order (UNIQUE constraint + explicit conflict check).
   */
  async rateOrder(
    orderId: string,
    customerId: string,
    dto: RateOrderDto,
  ): Promise<OrderRatingResponse> {
    // 1. Fetch order — includes driver association
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, customerId: true, driverId: true, status: true, rating: true },
    })

    if (!order) {
      throw new NotFoundException({
        message: 'الطلب مش موجود',
        code: 'ORDER_NOT_FOUND',
      })
    }

    // Security: ownership
    if (order.customerId !== customerId) {
      throw new NotFoundException({
        message: 'الطلب مش موجود',
        code: 'ORDER_NOT_FOUND',
      })
    }

    // Only delivered orders can be rated
    if (order.status !== 'delivered') {
      throw new BadRequestException({
        message: 'مينفعش تقيّم غير الطلبات اللي اتسلمت',
        code: 'ORDER_NOT_DELIVERED',
      })
    }

    // Duplicate rating check (complements DB unique constraint)
    if (order.rating) {
      throw new ConflictException({
        message: 'الطلب ده اتقيّم قبل كده',
        code: 'ORDER_ALREADY_RATED',
      })
    }

    if (!order.driverId) {
      throw new BadRequestException({
        message: 'محدش سائق مرتبط بالطلب ده',
        code: 'NO_DRIVER_ON_ORDER',
      })
    }

    const driverId = order.driverId

    // 2. Persist rating + update driver metrics atomically
    let updatedDriver: { avgRating: any; ratedDeliveryCount: number } | null = null

    await this.prisma.$transaction(async (tx) => {
      // Create the rating record (DB UNIQUE constraint handles race conditions)
      await tx.orderRating.create({
        data: {
          orderId,
          customerId,
          driverId,
          value: dto.value,
          review: dto.review,
        },
      })

      // Fetch current driver metrics
      const driver = await tx.driver.findUnique({
        where: { id: driverId },
        select: { avgRating: true, ratedDeliveryCount: true },
      })

      if (!driver) {
        throw new BadRequestException({
          message: 'سجل السائق مش موجود',
          code: 'DRIVER_NOT_FOUND',
        })
      }

      // Incrementally recompute rolling average
      const prevCount = driver.ratedDeliveryCount
      const prevAvg = driver.avgRating ? Number(driver.avgRating) : 0
      const newCount = prevCount + 1
      const newAvg = Math.round(((prevAvg * prevCount + dto.value) / newCount) * 100) / 100

      updatedDriver = await tx.driver.update({
        where: { id: driverId },
        data: {
          avgRating: newAvg,
          ratedDeliveryCount: newCount,
        },
        select: { avgRating: true, ratedDeliveryCount: true },
      })
    })

    // 3. Trigger tier evaluation (non-blocking — failure must not fail the rating)
    if (this.driverTierService) {
      this.driverTierService.evaluateTier(driverId).catch((err: unknown) => {
        this.logger.warn(`rateOrder: tier evaluation failed for driver ${driverId}: ${String(err)}`)
      })
    }

    return {
      orderId,
      value: dto.value,
      driverAvgRating: updatedDriver ? Number((updatedDriver as any).avgRating) : dto.value,
      driverRatedDeliveryCount: updatedDriver ? (updatedDriver as any).ratedDeliveryCount : 1,
    }
  }

  // ─── Story 7.4: First-Order DelightMoment — Ack ─────────────────────────────

  /**
   * Acknowledge that the customer has seen the first-order delight animation.
   * Sets user.hasSeenFirstOrderDelight = true so the overlay is never shown again.
   *
   * Security: order must belong to the requesting customer.
   *
   * Story 7.4 AC2.
   */
  async ackFirstOrderDelight(
    orderId: string,
    customerId: string,
  ): Promise<AckFirstOrderDelightResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, customerId: true, isFirstDelivered: true },
    })

    if (!order || order.customerId !== customerId) {
      throw new NotFoundException({
        message: 'Order not found',
        code: 'ORDER_NOT_FOUND',
      })
    }

    // Idempotent: always mark as seen even if flag was already true
    await this.prisma.user.update({
      where: { id: customerId },
      data: { hasSeenFirstOrderDelight: true },
    })

    return { acknowledged: true }
  }
}
