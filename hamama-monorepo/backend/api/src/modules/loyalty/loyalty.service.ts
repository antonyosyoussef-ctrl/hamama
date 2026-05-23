/**
 * LoyaltyService — Story 11.4: حمامة بوينتس
 *
 * Handles:
 *   - Balance retrieval
 *   - Points history (paginated)
 *   - Credit points after order delivery (1% of net paid subtotal, floored)
 *   - Redeem points at checkout (max min(balance, 50), only when best discount)
 *   - Daily cron: warn at day 83, expire at day 90 if no order placed
 */
import { Injectable, Logger, BadRequestException } from '@nestjs/common'
import { Cron } from '@nestjs/schedule'
import { PrismaService } from '../../prisma/prisma.service'
import { FcmService } from '../fcm/fcm.service'
import type { LoyaltyBalanceResponse, LoyaltyHistoryResponse } from '@hamama/shared-types'
import type { Prisma } from '@prisma/client'

/** Points per EGP: 1% = 0.01, so 1 point per 100 EGP; story says 1 point per 100 EGP (1%) */
const POINTS_EARN_RATE = 0.01

/** Maximum loyalty points redeemable per order */
const MAX_REDEEM_PER_ORDER = 50

/** Minimum balance required to use points toggle */
const MIN_BALANCE_TO_REDEEM = 10

/** Days of inactivity before expiry warning */
const EXPIRY_WARNING_DAYS = 83

/** Days of inactivity before full expiry */
const EXPIRY_DAYS = 90

@Injectable()
export class LoyaltyService {
  private readonly logger = new Logger(LoyaltyService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcmService: FcmService,
  ) {}

  // ─── Public read endpoints ─────────────────────────────────────────────────

  async getBalance(userId: string): Promise<LoyaltyBalanceResponse> {
    const account = await this.prisma.loyaltyAccount.findUnique({
      where: { userId },
      select: { balance: true, updatedAt: true },
    })
    return {
      balance: account?.balance ?? 0,
      lastUpdatedAt: account?.updatedAt?.toISOString() ?? null,
    }
  }

  async getHistory(userId: string, page = 1, pageSize = 20): Promise<LoyaltyHistoryResponse> {
    const account = await this.prisma.loyaltyAccount.findUnique({
      where: { userId },
      select: { id: true },
    })

    if (!account) {
      return { balance: 0, transactions: [], total: 0, page, pageSize }
    }

    const skip = (page - 1) * pageSize
    const [balance, total, txs] = await Promise.all([
      this.prisma.loyaltyAccount.findUnique({
        where: { id: account.id },
        select: { balance: true },
      }),
      this.prisma.loyaltyTransaction.count({ where: { loyaltyAccountId: account.id } }),
      this.prisma.loyaltyTransaction.findMany({
        where: { loyaltyAccountId: account.id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
    ])

    return {
      balance: balance?.balance ?? 0,
      transactions: txs.map((tx) => ({
        id: tx.id,
        type: tx.type as 'earned' | 'redeemed' | 'expired',
        amount: tx.amount,
        orderId: tx.orderId ?? null,
        note: tx.note ?? null,
        createdAt: tx.createdAt.toISOString(),
      })),
      total,
      page,
      pageSize,
    }
  }

  // ─── Points earning (called after order delivered) ─────────────────────────

  /**
   * Credit loyalty points after an order is delivered.
   * 1% of netPaidSubtotal, floored to integer.
   * AC8: if loyaltyDiscountEGP > 0, we subtract it from the net subtotal before earning.
   *
   * Fire-and-forget — caller should call .catch() and log.
   */
  async creditPoints(userId: string, orderId: string, netPaidSubtotal: number): Promise<void> {
    const points = Math.floor(netPaidSubtotal * POINTS_EARN_RATE)
    if (points <= 0) {
      this.logger.log(`No points to credit for order ${orderId} (subtotal ${netPaidSubtotal})`)
      return
    }

    await this.prisma.$transaction(async (tx) => {
      const account = await tx.loyaltyAccount.upsert({
        where: { userId },
        create: { userId, balance: points, lastOrderAt: new Date() },
        update: {
          balance: { increment: points },
          lastOrderAt: new Date(),
        },
      })

      await tx.loyaltyTransaction.create({
        data: {
          loyaltyAccountId: account.id,
          type: 'earned',
          amount: points,
          orderId,
          note: `طلب #${orderId.slice(0, 8)} — كسبت ${points} بوينت`,
        },
      })
    })

    this.logger.log(`Credited ${points} loyalty points to user ${userId} for order ${orderId}`)
  }

  // ─── Points redemption (called at checkout) ────────────────────────────────

  /**
   * Returns how many points would be redeemed for the current user.
   * Returns 0 if balance < MIN_BALANCE_TO_REDEEM.
   */
  async getRedemptionAmount(userId: string): Promise<number> {
    const account = await this.prisma.loyaltyAccount.findUnique({
      where: { userId },
      select: { balance: true },
    })
    if (!account || account.balance < MIN_BALANCE_TO_REDEEM) return 0
    return Math.min(account.balance, MAX_REDEEM_PER_ORDER)
  }

  /**
   * Deduct points from the account after a redeemed order is created.
   * Must be called inside a Prisma transaction (tx).
   *
   * @throws BadRequestException if balance is insufficient (race condition guard)
   */
  async redeemPoints(
    userId: string,
    orderId: string,
    pointsToRedeem: number,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const account = await tx.loyaltyAccount.findUnique({
      where: { userId },
      select: { id: true, balance: true },
    })

    if (!account || account.balance < pointsToRedeem) {
      throw new BadRequestException({
        message: 'رصيد البوينتس مش كافي',
        code: 'INSUFFICIENT_LOYALTY_POINTS',
      })
    }

    await tx.loyaltyAccount.update({
      where: { id: account.id },
      data: {
        balance: { decrement: pointsToRedeem },
        lastOrderAt: new Date(),
      },
    })

    await tx.loyaltyTransaction.create({
      data: {
        loyaltyAccountId: account.id,
        type: 'redeemed',
        amount: -pointsToRedeem,
        orderId,
        note: `استخدمت ${pointsToRedeem} بوينت في طلب #${orderId.slice(0, 8)}`,
      },
    })
  }

  // ─── Cron: daily expiry check ──────────────────────────────────────────────

  /**
   * Daily at 02:00 UTC:
   *   1. Warn users whose lastOrderAt was exactly 83 days ago (day 83 → expiry in 7 days)
   *   2. Expire accounts whose lastOrderAt was 90+ days ago and balance > 0
   */
  @Cron('0 2 * * *')
  async checkExpiryAndWarn(): Promise<void> {
    this.logger.log('Running loyalty expiry check…')

    const now = new Date()

    const warningThresholdFrom = new Date(now)
    warningThresholdFrom.setDate(warningThresholdFrom.getDate() - EXPIRY_WARNING_DAYS - 1)
    const warningThresholdTo = new Date(now)
    warningThresholdTo.setDate(warningThresholdTo.getDate() - EXPIRY_WARNING_DAYS)

    const expiryThreshold = new Date(now)
    expiryThreshold.setDate(expiryThreshold.getDate() - EXPIRY_DAYS)

    // 1. Send expiry warning FCM to users at day 83
    const warnAccounts = await this.prisma.loyaltyAccount.findMany({
      where: {
        balance: { gt: 0 },
        lastOrderAt: {
          gte: warningThresholdFrom,
          lt: warningThresholdTo,
        },
      },
      include: { user: { select: { fcmToken: true } } },
    })

    for (const account of warnAccounts) {
      await this.fcmService.sendToToken(
        account.user.fcmToken,
        'بوينتسك هتنتهي قريباً! 🐦',
        `بوينتسك هتنتهي خلال 7 أيام — اطلب دلوقتي!`,
        { type: 'loyalty_expiry_warning', balance: String(account.balance) },
      )
    }

    // 2. Expire accounts with 90+ days inactivity
    const expireAccounts = await this.prisma.loyaltyAccount.findMany({
      where: {
        balance: { gt: 0 },
        lastOrderAt: {
          lt: expiryThreshold,
        },
      },
    })

    for (const account of expireAccounts) {
      const expiredPoints = account.balance
      await this.prisma.$transaction(async (tx) => {
        await tx.loyaltyAccount.update({
          where: { id: account.id },
          data: { balance: 0 },
        })
        await tx.loyaltyTransaction.create({
          data: {
            loyaltyAccountId: account.id,
            type: 'expired',
            amount: expiredPoints,
            note: `انتهت صلاحية ${expiredPoints} بوينت بعد 90 يوم بدون طلبات`,
          },
        })
      })
      this.logger.log(`Expired ${expiredPoints} points for account ${account.id}`)
    }

    this.logger.log(
      `Loyalty expiry check complete: ${warnAccounts.length} warned, ${expireAccounts.length} expired`,
    )
  }
}
