/**
 * PaymentsService Unit Tests — Story 4.3 Task 10.2
 *
 * Tests: initiate payment, webhook handling, HMAC validation, InstaPay ref validation, status query.
 */

// Mock @nestjs/schedule before any imports so the missing `cron` dep doesn't break module load
jest.mock('@nestjs/schedule', () => ({
  Cron: () => () => {},
  CronExpression: { EVERY_5_MINUTES: '*/5 * * * *' },
}))

import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common'
import { PaymentsService } from '../payments.service'
import { PrismaService } from '../../../prisma/prisma.service'
import { PaymobService } from '../paymob.service'
import { OrdersService } from '../../orders/orders.service'
import * as hmacValidator from '../utils/hmac-validator'

jest.mock('../utils/hmac-validator')

const mockValidatePaymobHmac = hmacValidator.validatePaymobHmac as jest.Mock

describe('PaymentsService', () => {
  let service: PaymentsService
  let prisma: jest.Mocked<PrismaService>
  let paymobService: jest.Mocked<PaymobService>
  let ordersService: jest.Mocked<OrdersService>

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        {
          provide: PrismaService,
          useValue: {
            order: {
              findUnique: jest.fn(),
              findFirst: jest.fn(),
              update: jest.fn(),
            },
            user: { findUnique: jest.fn() },
          },
        },
        {
          provide: PaymobService,
          useValue: {
            authenticate: jest.fn(),
            registerOrder: jest.fn(),
            requestPaymentKey: jest.fn(),
            initiateWalletPayment: jest.fn(),
            getIntegrationId: jest.fn(),
            requestCardPaymentToken: jest.fn(),
          },
        },
        {
          provide: OrdersService,
          useValue: {
            confirmDigitalPayment: jest.fn(),
            failDigitalPayment: jest.fn(),
          },
        },
      ],
    }).compile()

    service = module.get<PaymentsService>(PaymentsService)
    prisma = module.get(PrismaService)
    paymobService = module.get(PaymobService)
    ordersService = module.get(OrdersService)

    mockValidatePaymobHmac.mockReturnValue(true)
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  // ─── initiatePayment ────────────────────────────────────────────────────────

  describe('initiatePayment()', () => {
    const mockOrder = {
      id: 'order-uuid',
      customerId: 'customer-uuid',
      paymentMethod: 'vodafone_cash',
      paymentStatus: 'pending_payment',
      totalAmount: 150.00,
      customer: { name: 'Ali', phone: '01012345678', email: null },
    }

    it('initiates Vodafone Cash payment and returns paymentToken', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue(mockOrder)
      paymobService.authenticate.mockResolvedValue('auth-token')
      paymobService.registerOrder.mockResolvedValue(99999)
      paymobService.getIntegrationId.mockReturnValue('vodafone-integration-id')
      paymobService.requestPaymentKey.mockResolvedValue('payment-token-abc')
      paymobService.initiateWalletPayment.mockResolvedValue('https://redirect.paymob.com')
      ;(prisma.order.update as jest.Mock).mockResolvedValue({})

      const result = await service.initiatePayment('order-uuid', 'customer-uuid')

      expect(result.paymentToken).toBe('payment-token-abc')
      expect(result.redirectUrl).toBe('https://redirect.paymob.com')
      expect(paymobService.initiateWalletPayment).toHaveBeenCalledWith('payment-token-abc', '01012345678')
    })

    it('initiates InstaPay payment and returns iframeId', async () => {
      const instapayOrder = { ...mockOrder, paymentMethod: 'instapay' }
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue(instapayOrder)
      paymobService.authenticate.mockResolvedValue('auth-token')
      paymobService.registerOrder.mockResolvedValue(88888)
      paymobService.getIntegrationId.mockReturnValue('instapay-integration-id')
      paymobService.requestPaymentKey.mockResolvedValue('instapay-token')
      ;(prisma.order.update as jest.Mock).mockResolvedValue({})

      const result = await service.initiatePayment('order-uuid', 'customer-uuid')

      expect(result.paymentToken).toBe('instapay-token')
      expect(result.iframeId).toBeDefined()
      expect(paymobService.initiateWalletPayment).not.toHaveBeenCalled()
    })

    it('throws NotFoundException when order not found', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue(null)

      await expect(service.initiatePayment('non-existent', 'customer-uuid')).rejects.toThrow(
        NotFoundException,
      )
    })

    it('throws NotFoundException when order belongs to different customer', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({
        ...mockOrder,
        customerId: 'other-customer',
      })

      await expect(service.initiatePayment('order-uuid', 'customer-uuid')).rejects.toThrow(
        NotFoundException,
      )
    })

    it('throws BadRequestException when order is not pending_payment', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({
        ...mockOrder,
        paymentStatus: 'payment_confirmed',
      })

      await expect(service.initiatePayment('order-uuid', 'customer-uuid')).rejects.toThrow(
        BadRequestException,
      )
    })

    it('throws BadRequestException for COD orders', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({
        ...mockOrder,
        paymentMethod: 'cash_on_delivery',
        paymentStatus: 'pending_payment',
      })

      await expect(service.initiatePayment('order-uuid', 'customer-uuid')).rejects.toThrow(
        BadRequestException,
      )
    })
  })

  // ─── handleWebhook ──────────────────────────────────────────────────────────

  describe('handleWebhook()', () => {
    const mockOrder = {
      id: 'order-uuid',
      customerId: 'customer-uuid',
      paymentMethod: 'vodafone_cash',
      paymentStatus: 'pending_payment',
    }

    const validWebhookPayload = {
      obj: {
        id: 11111,
        order: { id: 99999 },
        success: true,
        amount_cents: 15000,
        source_data: { type: 'wallet', sub_type: 'VODAFONE', pan: '01012345678' },
        data: {},
      },
    }

    it('throws UnauthorizedException for invalid HMAC signature', async () => {
      mockValidatePaymobHmac.mockReturnValue(false)

      await expect(service.handleWebhook(validWebhookPayload, 'bad-hmac')).rejects.toThrow(
        UnauthorizedException,
      )
    })

    it('confirms order on successful Vodafone Cash payment', async () => {
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(mockOrder)

      await service.handleWebhook(validWebhookPayload, 'valid-hmac')

      expect(ordersService.confirmDigitalPayment).toHaveBeenCalledWith('order-uuid', '11111')
    })

    it('fails order on unsuccessful payment', async () => {
      const failedPayload = {
        obj: { ...validWebhookPayload.obj, success: false },
      }
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(mockOrder)

      await service.handleWebhook(failedPayload, 'valid-hmac')

      expect(ordersService.failDigitalPayment).toHaveBeenCalledWith('order-uuid')
    })

    it('is idempotent — skips already processed webhook', async () => {
      const confirmedOrder = { ...mockOrder, paymentStatus: 'payment_confirmed' }
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(confirmedOrder)

      await service.handleWebhook(validWebhookPayload, 'valid-hmac')

      expect(ordersService.confirmDigitalPayment).not.toHaveBeenCalled()
      expect(ordersService.failDigitalPayment).not.toHaveBeenCalled()
    })

    it('silently returns for unknown Paymob order ID', async () => {
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(null)

      // Should NOT throw — Paymob may retry for unknown orders
      await expect(service.handleWebhook(validWebhookPayload, 'valid-hmac')).resolves.not.toThrow()
    })

    it('fails InstaPay order when transaction reference is missing (NFR-06.4)', async () => {
      const instapayOrder = { ...mockOrder, paymentMethod: 'instapay' }
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(instapayOrder)

      const instapayPayloadNoTxnRef = {
        obj: {
          ...validWebhookPayload.obj,
          source_data: { type: 'bank_installment', sub_type: 'INSTAPAY' },
          data: {}, // No transaction_no
        },
      }

      await service.handleWebhook(instapayPayloadNoTxnRef, 'valid-hmac')

      // No transaction reference → order must be failed (NFR-06.4)
      expect(ordersService.failDigitalPayment).toHaveBeenCalledWith('order-uuid')
      expect(ordersService.confirmDigitalPayment).not.toHaveBeenCalled()
    })

    it('confirms InstaPay order when transaction reference is present', async () => {
      const instapayOrder = { ...mockOrder, paymentMethod: 'instapay' }
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(instapayOrder)

      const instapayPayloadWithTxnRef = {
        obj: {
          ...validWebhookPayload.obj,
          source_data: { type: 'bank_installment', sub_type: 'INSTAPAY' },
          data: { transaction_no: 'TXNREF12345' },
        },
      }

      await service.handleWebhook(instapayPayloadWithTxnRef, 'valid-hmac')

      expect(ordersService.confirmDigitalPayment).toHaveBeenCalled()
    })

    it('Story 14-1: confirms international_card order and stores maskedCard + cardBrand', async () => {
      const intlCardOrder = { ...mockOrder, paymentMethod: 'international_card' }
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(intlCardOrder)
      ;(prisma.order.update as jest.Mock).mockResolvedValue({})

      const intlCardPayload = {
        obj: {
          id: 11111,
          order: { id: 99999 },
          success: true,
          amount_cents: 25000,
          card_num: 'XXXXXXXXXXXX4242',
          source_data: { type: 'card', sub_type: 'visa' },
          data: {},
        },
      }

      await service.handleWebhook(intlCardPayload, 'valid-hmac')

      expect(prisma.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ maskedCard: '4242', cardBrand: 'visa' }),
        }),
      )
      expect(ordersService.confirmDigitalPayment).toHaveBeenCalledWith('order-uuid', '11111')
    })

    it('Story 14-1: stores cardBrand=mastercard for Mastercard webhook', async () => {
      const intlCardOrder = { ...mockOrder, paymentMethod: 'international_card' }
      ;(prisma.order.findFirst as jest.Mock).mockResolvedValue(intlCardOrder)
      ;(prisma.order.update as jest.Mock).mockResolvedValue({})

      const mastercardPayload = {
        obj: {
          id: 22222,
          order: { id: 99999 },
          success: true,
          amount_cents: 30000,
          card_num: 'XXXXXXXXXXXX5353',
          source_data: { type: 'card', sub_type: 'mastercard' },
          data: {},
        },
      }

      await service.handleWebhook(mastercardPayload, 'valid-hmac')

      expect(prisma.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ maskedCard: '5353', cardBrand: 'mastercard' }),
        }),
      )
    })
  })

  // ─── initiateInternationalCardPayment ───────────────────────────────────────

  describe('initiateInternationalCardPayment() — Story 14-1', () => {
    const mockIntlOrder = {
      id: 'order-intl',
      customerId: 'customer-uuid',
      paymentMethod: 'international_card',
      totalAmount: 250.00,
      customer: { name: 'Ahmed', phone: '01098765432', email: null },
    }

    it('returns paymentToken and iframeUrl for international_card order', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue(mockIntlOrder)
      ;(prisma.order.update as jest.Mock).mockResolvedValue({})
      paymobService.requestCardPaymentToken.mockResolvedValue({
        paymentToken: 'intl-token-xyz',
        iframeUrl: 'https://accept.paymob.com/api/acceptance/iframes/999?payment_token=intl-token-xyz',
        paymobOrderId: 77777,
      })

      const result = await service.initiateInternationalCardPayment('order-intl', 'customer-uuid')

      expect(result.paymentToken).toBe('intl-token-xyz')
      expect(result.iframeUrl).toContain('payment_token=intl-token-xyz')
      expect(prisma.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ paymobOrderId: '77777' }),
        }),
      )
    })

    it('throws NotFoundException when order not found', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue(null)

      await expect(
        service.initiateInternationalCardPayment('missing-order', 'customer-uuid'),
      ).rejects.toThrow(NotFoundException)
    })

    it('throws BadRequestException when paymentMethod is not international_card', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({
        ...mockIntlOrder,
        paymentMethod: 'vodafone_cash',
      })

      await expect(
        service.initiateInternationalCardPayment('order-intl', 'customer-uuid'),
      ).rejects.toThrow(BadRequestException)
    })
  })

  // ─── getPaymentStatus ───────────────────────────────────────────────────────

  describe('getPaymentStatus()', () => {
    it('returns current payment status for order owner', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({
        id: 'order-uuid',
        customerId: 'customer-uuid',
        paymentStatus: 'pending_payment',
        paymentMethod: 'vodafone_cash',
      })

      const result = await service.getPaymentStatus('order-uuid', 'customer-uuid')

      expect(result.orderId).toBe('order-uuid')
      expect(result.paymentStatus).toBe('pending_payment')
      expect(result.paymentMethod).toBe('vodafone_cash')
    })

    it('throws NotFoundException for non-existent order', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue(null)

      await expect(service.getPaymentStatus('bad-id', 'customer-uuid')).rejects.toThrow(
        NotFoundException,
      )
    })

    it('throws NotFoundException when order belongs to different customer', async () => {
      ;(prisma.order.findUnique as jest.Mock).mockResolvedValue({
        id: 'order-uuid',
        customerId: 'other-customer',
        paymentStatus: 'payment_confirmed',
        paymentMethod: 'instapay',
      })

      await expect(service.getPaymentStatus('order-uuid', 'customer-uuid')).rejects.toThrow(
        NotFoundException,
      )
    })
  })
})
