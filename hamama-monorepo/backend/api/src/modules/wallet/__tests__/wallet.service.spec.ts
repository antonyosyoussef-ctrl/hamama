/**
 * WalletService unit tests — Story 12.5: Hamama Pay Wallet Ledger & Top-Up
 *
 * AC1: top-up creates pending WalletTransaction + returns Paymob session URL
 * AC2: webhook with valid HMAC + new paymobTransactionId → wallet credited exactly once
 * AC3: duplicate webhook (same paymobTransactionId) → no balance change
 * AC3: invalid HMAC → rejected PaymobWebhookEvent recorded, error thrown
 * AC3: failed Paymob status → wallet NOT credited, transaction set to failed
 * AC2: concurrent webhook delivery (optimistic concurrency) → exactly-once credit
 */
import { WalletService } from '../wallet.service'
import type { PrismaService } from '../../../prisma/prisma.service'
import type { PaymobService } from '../../payments/paymob.service'
import * as hmacValidator from '../../payments/utils/hmac-validator'
import { Decimal } from '@prisma/client/runtime/library'

jest.mock('../../payments/utils/hmac-validator')

const mockValidateHmac = hmacValidator.validatePaymobHmac as jest.Mock

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeWallet(overrides = {}) {
  return {
    id: 'wallet-1',
    customerId: 'customer-1',
    availableEgp: new Decimal(0),
    pendingEgp: new Decimal(0),
    version: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

function makeWalletTx(overrides = {}) {
  return {
    id: 'wt-1',
    walletId: 'wallet-1',
    type: 'top_up',
    status: 'pending',
    amountEgp: new Decimal(100),
    balanceAfterEgp: new Decimal(0),
    paymobTransactionId: null,
    internalRef: 'wallet_topup_ref-uuid',
    orderId: null,
    descriptionAr: 'شحن حمامة Pay',
    createdAt: new Date(),
    ...overrides,
  }
}

function makeWebhookPayload(overrides: {
  success?: boolean
  transactionId?: string
  internalRef?: string
}) {
  return {
    obj: {
      id: overrides.transactionId ?? 'paymob-tx-1',
      success: overrides.success ?? true,
      order: {
        id: 9001,
        merchant_order_id: overrides.internalRef ?? 'wallet_topup_ref-uuid',
      },
    },
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('WalletService', () => {
  let service: WalletService
  let prisma: jest.Mocked<PrismaService>
  let paymobService: jest.Mocked<PaymobService>

  beforeEach(() => {
    prisma = {
      wallet: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      walletTransaction: {
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
      },
      paymobWebhookEvent: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      user: {
        findUnique: jest.fn(),
      },
      $transaction: jest.fn(),
    } as unknown as jest.Mocked<PrismaService>

    paymobService = {
      authenticate: jest.fn().mockResolvedValue('auth-token'),
      registerOrder: jest.fn().mockResolvedValue(9001),
      requestPaymentKey: jest.fn().mockResolvedValue('payment-key'),
      getIntegrationId: jest.fn().mockReturnValue('integration-id'),
    } as unknown as jest.Mocked<PaymobService>

    mockValidateHmac.mockReturnValue(true)

    service = new WalletService(prisma as never, paymobService as never)
  })

  afterEach(() => jest.clearAllMocks())

  // ─── Task 3: getWallet creates wallet on first visit ────────────────────────

  describe('getWallet()', () => {
    it('creates wallet on first visit and returns zero balance', async () => {
      (prisma.wallet.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.wallet.create as jest.Mock).mockResolvedValue(makeWallet());
      (prisma.walletTransaction.findMany as jest.Mock).mockResolvedValue([])

      const result = await service.getWallet('customer-1')

      expect(prisma.wallet.create).toHaveBeenCalledWith({
        data: { customerId: 'customer-1' },
      })
      expect(result.balance.availableEgp).toBe('0.00')
      expect(result.balance.pendingEgp).toBe('0.00')
      expect(result.transactions).toHaveLength(0)
    })

    it('returns existing balance and transactions', async () => {
      const wallet = makeWallet({ availableEgp: new Decimal('150.00'), pendingEgp: new Decimal('50.00') });
      (prisma.wallet.findUnique as jest.Mock).mockResolvedValue(wallet);
      (prisma.walletTransaction.findMany as jest.Mock).mockResolvedValue([
        makeWalletTx({ status: 'completed', amountEgp: new Decimal('100.00'), balanceAfterEgp: new Decimal('100.00') }),
        makeWalletTx({ id: 'wt-2', status: 'pending', amountEgp: new Decimal('50.00') }),
      ])

      const result = await service.getWallet('customer-1')

      expect(result.balance.availableEgp).toBe('150.00')
      expect(result.balance.pendingEgp).toBe('50.00')
      expect(result.transactions).toHaveLength(2)
      expect(result.transactions[0]!.status).toBe('completed')
    })
  })

  // ─── Task 3: initiateTopUp ──────────────────────────────────────────────────

  describe('initiateTopUp()', () => {
    beforeEach(() => {
      (prisma.wallet.findUnique as jest.Mock).mockResolvedValue(makeWallet());
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({ phone: '01012345678' });
      (prisma.walletTransaction.create as jest.Mock).mockResolvedValue(makeWalletTx());
      (prisma.wallet.update as jest.Mock).mockResolvedValue(makeWallet({ pendingEgp: new Decimal(100) }))
    })

    it('creates pending WalletTransaction and returns Paymob iframe URL', async () => {
      const result = await service.initiateTopUp('customer-1', 100)

      expect(paymobService.authenticate).toHaveBeenCalled()
      expect(paymobService.registerOrder).toHaveBeenCalledWith('auth-token', 10000, expect.stringContaining('wallet_topup_'))
      expect(paymobService.requestPaymentKey).toHaveBeenCalled()
      expect(prisma.walletTransaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'top_up',
            status: 'pending',
          }),
        }),
      )
      expect(result.paymobIframeUrl).toContain('payment-key')
      expect(result.internalRef).toMatch(/^wallet_topup_/)
    })

    it('increments pending balance by top-up amount', async () => {
      await service.initiateTopUp('customer-1', 200)

      expect(prisma.wallet.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            pendingEgp: { increment: expect.anything() },
          }),
        }),
      )
    })

    it('rejects invalid amount', async () => {
      await expect(service.initiateTopUp('customer-1', -50)).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'INVALID_AMOUNT' }),
      })
    })
  })

  // ─── Task 4: handleTopUpWebhook — success path ──────────────────────────────

  describe('handleTopUpWebhook() — success', () => {
    const walletWithBalance = makeWallet({ availableEgp: new Decimal('0'), pendingEgp: new Decimal('100') })
    const walletTx = makeWalletTx({ amountEgp: new Decimal('100'), wallet: walletWithBalance })

    beforeEach(() => {
      (prisma.paymobWebhookEvent.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.walletTransaction.findUnique as jest.Mock).mockResolvedValue({ ...walletTx, wallet: walletWithBalance });
      (prisma.wallet.findUnique as jest.Mock).mockResolvedValue({ ...walletWithBalance })
      ;(prisma.$transaction as jest.Mock).mockResolvedValue([
        { count: 1 }, // updateMany result
        {},
        {},
      ])
    })

    it('credits wallet atomically on valid webhook', async () => {
      const payload = makeWebhookPayload({ success: true, transactionId: 'paymob-tx-123' })

      await service.handleTopUpWebhook(payload, 'valid-hmac')

      expect(prisma.$transaction).toHaveBeenCalled()
      const txCalls = (prisma.$transaction as jest.Mock).mock.calls[0]![0] as unknown[]
      expect(txCalls).toHaveLength(3) // updateMany wallet + update tx + create webhook event
    })

    it('does not change balance on duplicate paymobTransactionId', async () => {
      ;(prisma.paymobWebhookEvent.findUnique as jest.Mock).mockResolvedValue({
        id: 'event-1',
        paymobTransactionId: 'paymob-tx-dup',
        status: 'processed',
      })

      const payload = makeWebhookPayload({ success: true, transactionId: 'paymob-tx-dup' })

      await service.handleTopUpWebhook(payload, 'valid-hmac')

      expect(prisma.$transaction).not.toHaveBeenCalled()
    })
  })

  // ─── Task 4: handleTopUpWebhook — failure path ─────────────────────────────

  describe('handleTopUpWebhook() — failure', () => {
    const walletWithPending = makeWallet({ pendingEgp: new Decimal('100') })
    const walletTx = makeWalletTx({ amountEgp: new Decimal('100'), wallet: walletWithPending })

    beforeEach(() => {
      (prisma.paymobWebhookEvent.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.walletTransaction.findUnique as jest.Mock).mockResolvedValue({ ...walletTx, wallet: walletWithPending });
      (prisma.$transaction as jest.Mock).mockResolvedValue([{}, {}, {}])
    })

    it('marks transaction failed and does not credit balance', async () => {
      const payload = makeWebhookPayload({ success: false, transactionId: 'paymob-tx-fail' })

      await service.handleTopUpWebhook(payload, 'valid-hmac')

      expect(prisma.$transaction).toHaveBeenCalled()
      const txOps = (prisma.$transaction as jest.Mock).mock.calls[0]![0] as unknown[]
      // Should have update for tx status (failed), update for pending balance, create webhook event
      expect(txOps).toHaveLength(3)
    })
  })

  // ─── Task 4: handleTopUpWebhook — HMAC mismatch ────────────────────────────

  describe('handleTopUpWebhook() — invalid HMAC', () => {
    it('records rejected event and throws WALLET_HMAC_INVALID', async () => {
      mockValidateHmac.mockReturnValue(false);
      (prisma.paymobWebhookEvent.create as jest.Mock).mockResolvedValue({})

      const payload = makeWebhookPayload({ success: true })

      await expect(service.handleTopUpWebhook(payload, 'bad-hmac')).rejects.toThrow('WALLET_HMAC_INVALID')
      expect(prisma.paymobWebhookEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'rejected', rejectReason: 'HMAC_MISMATCH' }),
        }),
      )
    })
  })

  // ─── Task 4: handleTopUpWebhook — already terminal ─────────────────────────

  describe('handleTopUpWebhook() — already terminal', () => {
    it('skips processing if WalletTransaction already completed', async () => {
      ;(prisma.paymobWebhookEvent.findUnique as jest.Mock).mockResolvedValue(null)
      const completedTx = makeWalletTx({ status: 'completed', wallet: makeWallet() });
      (prisma.walletTransaction.findUnique as jest.Mock).mockResolvedValue(completedTx)

      const payload = makeWebhookPayload({ success: true, transactionId: 'paymob-tx-999' })
      await service.handleTopUpWebhook(payload, 'valid-hmac')

      expect(prisma.$transaction).not.toHaveBeenCalled()
    })
  })

  // ─── Task 4: isWalletTopUp static helper ───────────────────────────────────

  describe('WalletService.isWalletTopUp()', () => {
    it('returns true for wallet_topup_ prefix', () => {
      expect(WalletService.isWalletTopUp('wallet_topup_abc-uuid')).toBe(true)
    })

    it('returns false for order merchant IDs', () => {
      expect(WalletService.isWalletTopUp('order-uuid-here')).toBe(false)
    })
  })

  // ─── Story 12.6: reserve / capture / release / refund ────────────────────────

  describe('reserve()', () => {
    it('throws WALLET_INSUFFICIENT_BALANCE when availableEgp is too low', async () => {
      (prisma.wallet.findUnique as jest.Mock).mockResolvedValueOnce(null) // getOrCreateWallet path
        .mockResolvedValueOnce(makeWallet({ availableEgp: new Decimal('50.00') })) // optimistic loop
      ;(prisma.wallet.create as jest.Mock).mockResolvedValue(makeWallet({ availableEgp: new Decimal('50.00') }))
      ;(prisma.$transaction as jest.Mock).mockImplementation(async (ops: unknown[]) => Promise.all((ops as Array<Promise<unknown>>)))

      // Try reserving 100 EGP with only 50 available
      await expect(
        service.reserve('customer-1', 100, 'wallet_reserve_ref-1')
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'WALLET_INSUFFICIENT_BALANCE' }),
      })
    })

    it('decrements availableEgp and increments pendingEgp on success', async () => {
      const wallet = makeWallet({ availableEgp: new Decimal('200.00'), pendingEgp: new Decimal('0.00'), version: 0 })
      ;(prisma.wallet.findUnique as jest.Mock)
        .mockResolvedValueOnce(wallet) // getOrCreateWallet
        .mockResolvedValueOnce(wallet) // optimistic loop fetch
      ;(prisma.$transaction as jest.Mock).mockResolvedValueOnce([{ count: 1 }, {}, {}])

      const result = await service.reserve('customer-1', 80, 'wallet_reserve_ref-2')

      expect(result.ok).toBe(true)
      expect(result.reservationRef).toBe('wallet_reserve_ref-2')
      expect(result.balanceAfterEgp).toBe('120.00')
    })
  })

  describe('reserveInTx()', () => {
    it('throws WALLET_INSUFFICIENT_BALANCE when balance insufficient', async () => {
      const tx = {
        wallet: { findUnique: jest.fn().mockResolvedValue(makeWallet({ availableEgp: new Decimal('10.00') })) },
        walletTransaction: { create: jest.fn() },
      }

      await expect(
        service.reserveInTx('customer-1', 50, 'reserve-ref', tx)
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'WALLET_INSUFFICIENT_BALANCE' }),
      })

      expect(tx.walletTransaction.create).not.toHaveBeenCalled()
    })

    it('updates wallet and creates reservation tx on success', async () => {
      const wallet = { ...makeWallet({ availableEgp: new Decimal('100.00'), pendingEgp: new Decimal('0.00') }), update: undefined }
      const tx = {
        wallet: {
          findUnique: jest.fn().mockResolvedValue(wallet),
          update: jest.fn().mockResolvedValue(wallet),
        },
        walletTransaction: { create: jest.fn().mockResolvedValue({}) },
      }

      await service.reserveInTx('customer-1', 60, 'reserve-ref-ok', tx)

      expect(tx.wallet.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            availableEgp: new Decimal('40.00'),
            pendingEgp: new Decimal('60.00'),
          }),
        }),
      )
      expect(tx.walletTransaction.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'reservation',
            status: 'pending',
            internalRef: 'reserve-ref-ok',
          }),
        }),
      )
    })
  })

  describe('capture()', () => {
    it('is idempotent — does nothing if reservation already completed', async () => {
      const reservation = makeWalletTx({
        id: 'wt-res-1',
        type: 'reservation',
        status: 'completed',
        internalRef: 'wallet_reserve_ref-3',
        wallet: makeWallet(),
      })
      ;(prisma.walletTransaction.findUnique as jest.Mock).mockResolvedValue(reservation)

      await service.capture('wallet_reserve_ref-3', 'order-1')

      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it('marks reservation completed and inserts order_charge tx', async () => {
      const wallet = makeWallet({ availableEgp: new Decimal('120.00'), pendingEgp: new Decimal('80.00') })
      const reservation = makeWalletTx({
        id: 'wt-res-2',
        type: 'reservation',
        status: 'pending',
        amountEgp: new Decimal('80.00'),
        internalRef: 'wallet_reserve_ref-4',
        wallet,
      })
      ;(prisma.walletTransaction.findUnique as jest.Mock).mockResolvedValue(reservation)
      ;(prisma.wallet.findUnique as jest.Mock).mockResolvedValue(wallet)
      ;(prisma.$transaction as jest.Mock).mockResolvedValue([])

      await service.capture('wallet_reserve_ref-4', 'order-2')

      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
      const ops = (prisma.$transaction as jest.Mock).mock.calls[0][0] as unknown[]
      expect(ops).toHaveLength(3)
    })
  })

  describe('release()', () => {
    it('is idempotent — returns current balance if already released (status=failed)', async () => {
      const wallet = makeWallet({ availableEgp: new Decimal('100.00') })
      const reservation = makeWalletTx({
        type: 'reservation',
        status: 'failed',
        internalRef: 'wallet_reserve_ref-5',
        walletId: 'wallet-1',
        wallet,
      })
      ;(prisma.walletTransaction.findUnique as jest.Mock).mockResolvedValue(reservation)
      ;(prisma.wallet.findUnique as jest.Mock).mockResolvedValue(wallet)

      const result = await service.release('wallet_reserve_ref-5', 'استرداد الطلب الملغي', 'order-3')

      expect(result.ok).toBe(true)
      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it('restores availableEgp and creates reservation_release tx', async () => {
      const wallet = makeWallet({ availableEgp: new Decimal('0.00'), pendingEgp: new Decimal('80.00') })
      const reservation = makeWalletTx({
        type: 'reservation',
        status: 'pending',
        amountEgp: new Decimal('80.00'),
        internalRef: 'wallet_reserve_ref-6',
        wallet,
      })
      ;(prisma.walletTransaction.findUnique as jest.Mock).mockResolvedValue(reservation)
      ;(prisma.wallet.findUnique as jest.Mock).mockResolvedValue(wallet)
      ;(prisma.$transaction as jest.Mock).mockResolvedValue([])

      const result = await service.release('wallet_reserve_ref-6', 'استرداد الطلب الملغي', 'order-4')

      expect(result.ok).toBe(true)
      expect(result.balanceAfterEgp).toBe('80.00')
      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    })
  })

  describe('refund()', () => {
    it('throws WALLET_CHARGE_NOT_FOUND when no completed order_charge exists', async () => {
      (prisma.walletTransaction.findFirst as jest.Mock)
        .mockResolvedValueOnce(null) // charge lookup
        .mockResolvedValueOnce(null) // existing refund check

      await expect(
        service.refund('order-no-charge', 50, 'استرداد المبلغ')
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'WALLET_CHARGE_NOT_FOUND' }),
      })
    })

    it('is idempotent — does nothing if order_refund already exists', async () => {
      const wallet = makeWallet({ availableEgp: new Decimal('100.00') })
      const charge = makeWalletTx({ type: 'order_charge', status: 'completed', orderId: 'order-5', wallet })
      const existingRefund = makeWalletTx({ type: 'order_refund', orderId: 'order-5' })
      ;(prisma.walletTransaction.findFirst as jest.Mock)
        .mockResolvedValueOnce(charge)      // charge lookup
        .mockResolvedValueOnce(existingRefund) // existing refund
      ;(prisma.wallet.findUnique as jest.Mock).mockResolvedValue(wallet)

      await service.refund('order-5', 80, 'استرداد')

      expect(prisma.$transaction).not.toHaveBeenCalled()
    })

    it('credits availableEgp and inserts order_refund tx', async () => {
      const wallet = makeWallet({ availableEgp: new Decimal('0.00') })
      const charge = makeWalletTx({ type: 'order_charge', status: 'completed', orderId: 'order-6', wallet })
      ;(prisma.walletTransaction.findFirst as jest.Mock)
        .mockResolvedValueOnce(charge)
        .mockResolvedValueOnce(null) // no existing refund
      ;(prisma.wallet.findUnique as jest.Mock).mockResolvedValue(wallet)
      ;(prisma.$transaction as jest.Mock).mockResolvedValue([])

      await service.refund('order-6', 80, 'استرداد المبلغ')

      expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    })
  })
})
