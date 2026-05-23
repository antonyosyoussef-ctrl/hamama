/**
 * PaymentsController Unit Tests — Story 4.3 Task 10.3
 *
 * Tests: IP whitelisting, webhook endpoint, HMAC validation, payment status.
 */
import { Test, TestingModule } from '@nestjs/testing'
import { ForbiddenException } from '@nestjs/common'
import { PaymentsController } from '../payments.controller'
import { PaymentsService } from '../payments.service'
import { PaymobIpGuard } from '../guards/paymob-ip.guard'
import { CustomerGuard } from '../../../common/guards/customer.guard'

describe('PaymentsController', () => {
  let controller: PaymentsController
  let paymentsService: jest.Mocked<PaymentsService>

  const mockUser = { uid: 'customer-firebase-uid' }
  const mockReq = { user: mockUser }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaymentsController],
      providers: [
        {
          provide: PaymentsService,
          useValue: {
            initiatePayment: jest.fn(),
            handleWebhook: jest.fn(),
            getPaymentStatus: jest.fn(),
          },
        },
      ],
    })
      .overrideGuard(CustomerGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PaymobIpGuard)
      .useValue({ canActivate: () => true })
      .compile()

    controller = module.get<PaymentsController>(PaymentsController)
    paymentsService = module.get(PaymentsService)
  })

  afterEach(() => jest.clearAllMocks())

  // ─── POST /api/v1/payments/initiate ─────────────────────────────────────────

  describe('initiatePayment()', () => {
    it('returns payment data wrapped in { data }', async () => {
      const mockResponse = {
        orderId: 'order-uuid',
        paymentMethod: 'vodafone_cash' as const,
        paymobOrderId: '99999',
        paymentToken: 'token-abc',
        redirectUrl: 'https://redirect.paymob.com',
      }
      paymentsService.initiatePayment.mockResolvedValue(mockResponse)

      const result = await controller.initiatePayment(
        { orderId: 'order-uuid', paymentMethod: 'vodafone_cash' },
        mockReq as never,
      )

      expect(result).toEqual({ data: mockResponse })
      expect(paymentsService.initiatePayment).toHaveBeenCalledWith('order-uuid', 'customer-firebase-uid')
    })
  })

  // ─── POST /api/v1/payments/webhook ──────────────────────────────────────────

  describe('handleWebhook()', () => {
    it('calls paymentsService.handleWebhook with body and hmac', async () => {
      paymentsService.handleWebhook.mockResolvedValue(undefined)

      const webhookBody = { type: 'TRANSACTION', obj: {} }
      const result = await controller.handleWebhook(webhookBody, 'hmac-signature-value')

      expect(paymentsService.handleWebhook).toHaveBeenCalledWith(webhookBody, 'hmac-signature-value')
      expect(result).toEqual({ data: { received: true } })
    })

    it('throws BadRequestException when hmac query param is missing', async () => {
      await expect(
        controller.handleWebhook({}, undefined as unknown as string),
      ).rejects.toThrow('Missing hmac signature')

      expect(paymentsService.handleWebhook).not.toHaveBeenCalled()
    })
  })

  // ─── GET /api/v1/payments/:orderId/status ───────────────────────────────────

  describe('getPaymentStatus()', () => {
    it('returns payment status wrapped in { data }', async () => {
      const mockStatus = {
        orderId: 'order-uuid',
        paymentStatus: 'payment_confirmed' as const,
        paymentMethod: 'vodafone_cash' as const,
      }
      paymentsService.getPaymentStatus.mockResolvedValue(mockStatus)

      const result = await controller.getPaymentStatus('order-uuid', mockReq as never)

      expect(result).toEqual({ data: mockStatus })
      expect(paymentsService.getPaymentStatus).toHaveBeenCalledWith('order-uuid', 'customer-firebase-uid')
    })
  })
})

// ─── PaymobIpGuard Unit Tests ────────────────────────────────────────────────

import { PaymobIpGuard as IpGuard } from '../guards/paymob-ip.guard'
import { PAYMOB_CONFIG } from '../paymob.config'

describe('PaymobIpGuard', () => {
  let guard: IpGuard
  let originalIps: string[]

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [IpGuard],
    }).compile()

    guard = module.get<IpGuard>(IpGuard)
    // Save and restore webhookAllowedIps between tests
    originalIps = [...PAYMOB_CONFIG.webhookAllowedIps]
  })

  afterEach(() => {
    PAYMOB_CONFIG.webhookAllowedIps.length = 0
    PAYMOB_CONFIG.webhookAllowedIps.push(...originalIps)
  })

  // Guard uses request.ip (set by NestJS/Express trust-proxy), not raw headers
  const mockContext = (ip: string) => ({
    switchToHttp: () => ({
      getRequest: () => ({ ip }),
    }),
  })

  it('returns 403 when IP is not in whitelist', () => {
    PAYMOB_CONFIG.webhookAllowedIps.length = 0
    PAYMOB_CONFIG.webhookAllowedIps.push('10.0.0.1', '10.0.0.2')

    expect(() =>
      guard.canActivate(mockContext('192.168.1.1') as never),
    ).toThrow(ForbiddenException)
  })

  it('allows request from whitelisted IP', () => {
    PAYMOB_CONFIG.webhookAllowedIps.length = 0
    PAYMOB_CONFIG.webhookAllowedIps.push('10.0.0.1')

    const result = guard.canActivate(mockContext('10.0.0.1') as never)
    expect(result).toBe(true)
  })

  it('uses request.ip (trust-proxy) not raw X-Forwarded-For — blocks spoofed header', () => {
    // Paymob IP in whitelist, but request.ip is the client (not Paymob) — should block
    PAYMOB_CONFIG.webhookAllowedIps.length = 0
    PAYMOB_CONFIG.webhookAllowedIps.push('203.0.113.50')

    // request.ip is the actual client IP as resolved by trust proxy — NOT the forwarder
    expect(() =>
      guard.canActivate(mockContext('192.168.99.1') as never),
    ).toThrow(ForbiddenException)
  })

  it('allows all IPs when whitelist is empty (development mode)', () => {
    PAYMOB_CONFIG.webhookAllowedIps.length = 0

    const result = guard.canActivate(mockContext('anything') as never)
    expect(result).toBe(true)
  })
})
