/**
 * Corporate Service — Story 12.4: B2B Corporate Catering Accounts
 *
 * Handles account creation, member invite, limit enforcement,
 * and corporate order creation.
 *
 * AC1: Corporate account creation with company info + member invite.
 * AC2: Bulk catering checkout with scheduled delivery.
 * AC3: Limit enforcement: budget cap, max line quantity, blocked windows.
 */
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common'
import { CorporateRepository } from './corporate.repository'
import type { CreateCorporateAccountDto, UpdateCorporateAccountDto } from './dto/create-corporate-account.dto'
import type { InviteMemberDto } from './dto/invite-member.dto'
import type { CreateCorporateOrderDto } from './dto/create-corporate-order.dto'
import type {
  CorporateLimits,
  CorporateViolation,
  CorporateCheckoutValidation,
} from '@hamama/shared-types'

const DELIVERY_FEE_EGP = 15

@Injectable()
export class CorporateService {
  constructor(private readonly repo: CorporateRepository) {}

  // ─── Admin Operations ─────────────────────────────────────────────────────

  async createAccount(dto: CreateCorporateAccountDto, adminId: string) {
    const account = await this.repo.createAccount(dto)
    await this.repo.writeAuditLog({
      action: 'corporate_account_created',
      entityType: 'corporate_account',
      entityId: account.id,
      performedBy: adminId,
      notes: `Created account: ${dto.companyName}`,
    })
    return this.formatAccount(account)
  }

  async updateAccount(id: string, dto: UpdateCorporateAccountDto, adminId: string) {
    const existing = await this.repo.findAccountById(id)
    if (!existing) throw new NotFoundException({ message: 'Corporate account not found', code: 'CORPORATE_ACCOUNT_NOT_FOUND' })

    const updated = await this.repo.updateAccount(id, dto)
    await this.repo.writeAuditLog({
      action: 'corporate_account_updated',
      entityType: 'corporate_account',
      entityId: id,
      performedBy: adminId,
      notes: `Updated account: ${updated.companyName}`,
    })
    return this.formatAccount(updated)
  }

  async listAccounts() {
    const accounts = await this.repo.findAllAccounts()
    return {
      accounts: accounts.map((a) => this.formatAccount(a)),
      total: accounts.length,
    }
  }

  async inviteMember(accountId: string, dto: InviteMemberDto, adminId: string) {
    const account = await this.repo.findAccountById(accountId)
    if (!account) throw new NotFoundException({ message: 'Corporate account not found', code: 'CORPORATE_ACCOUNT_NOT_FOUND' })

    const user = await this.repo.findUserByPhone(dto.phone)
    if (!user || user.role !== 'customer') {
      throw new BadRequestException({
        message: 'رقم الهاتف غير موجود أو غير مسجّل كعميل',
        code: 'CORPORATE_MEMBER_USER_NOT_FOUND',
      })
    }

    const member = await this.repo.inviteMember(accountId, user.id, dto.role)
    await this.repo.writeAuditLog({
      action: 'corporate_member_invited',
      entityType: 'corporate_account',
      entityId: accountId,
      performedBy: adminId,
      notes: `Invited ${dto.phone} as ${dto.role}`,
    })
    return {
      member: {
        id: member.id,
        corporateAccountId: member.corporateAccountId,
        customerId: member.customerId,
        customerPhone: member.customer.phone,
        role: member.role,
        invitedAt: member.invitedAt.toISOString(),
        acceptedAt: member.acceptedAt?.toISOString() ?? null,
      },
    }
  }

  // ─── Customer Operations ──────────────────────────────────────────────────

  async getMyCorporateAccounts(customerId: string) {
    const memberships = await this.repo.findMemberByCustomer(customerId)
    return {
      accounts: memberships.map((m) => this.formatAccount(m.corporateAccount)),
    }
  }

  async validateCorporateOrder(
    dto: CreateCorporateOrderDto,
    customerId: string,
  ): Promise<CorporateCheckoutValidation> {
    const member = await this.repo.findConfirmedMember(customerId, dto.corporateAccountId)
    if (!member) {
      throw new ForbiddenException({
        message: 'لست عضوًا معتمدًا في هذا الحساب التجاري',
        code: 'CORPORATE_NOT_A_MEMBER',
      })
    }

    const account = await this.repo.findAccountById(dto.corporateAccountId)
    if (!account || !account.isActive) {
      throw new NotFoundException({ message: 'Corporate account not found or inactive', code: 'CORPORATE_ACCOUNT_NOT_FOUND' })
    }

    const limits = account.limitsJson as unknown as CorporateLimits
    const violations = this.checkLimits(dto, limits)
    return { ok: violations.length === 0, violations }
  }

  async createCorporateOrder(dto: CreateCorporateOrderDto, customerId: string, neighborhoodId: string) {
    // Re-validate server-side — never trust client validate result
    const validation = await this.validateCorporateOrder(dto, customerId)
    if (!validation.ok) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'CORPORATE_LIMIT_VIOLATION',
        violations: validation.violations,
        timestamp: new Date().toISOString(),
      })
    }

    const deliveryFee = DELIVERY_FEE_EGP
    const itemsTotal = dto.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
    const totalAmount = itemsTotal + deliveryFee

    // Parse scheduled delivery: deliveryDate + start of deliveryWindow
    const scheduledFor = this.parseScheduledFor(dto.deliveryDate, dto.deliveryWindow)

    const order = await this.repo.createCorporateOrder({
      customerId,
      neighborhoodId,
      paymentMethod: dto.paymentMethod,
      totalAmount,
      deliveryFee,
      deliveryAddressId: dto.deliveryAddressId,
      corporateAccountId: dto.corporateAccountId,
      deliveryWindow: dto.deliveryWindow,
      participantCount: dto.participantCount,
      scheduledFor,
      items: dto.items.map((item) => ({
        ...item,
        neighborhoodId,
      })),
    })

    // Receipt URL: server-rendered HTML receipt for MVP
    const receiptUrl = `/api/v1/corporate/orders/${order.id}/receipt`

    return {
      orderId: order.id,
      scheduledFor: scheduledFor.toISOString(),
      receiptUrl,
    }
  }

  // ─── Limit Enforcement ────────────────────────────────────────────────────

  checkLimits(dto: CreateCorporateOrderDto, limits: CorporateLimits): CorporateViolation[] {
    const violations: CorporateViolation[] = []

    // Budget check
    const deliveryFee = DELIVERY_FEE_EGP
    const itemsTotal = dto.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
    const totalAmount = itemsTotal + deliveryFee
    if (totalAmount > limits.perOrderBudgetEgp) {
      violations.push({
        rule: 'budget',
        message: `الميزانية أعلى من الحد المسموح: ${limits.perOrderBudgetEgp} ج.م`,
      })
    }

    // Max line quantity check
    for (const item of dto.items) {
      if (item.quantity > limits.maxLineQuantity) {
        violations.push({
          rule: 'quantity',
          ingredientLabelAr: item.productName,
          message: 'الكمية أكبر من الحد المسموح للصنف',
        })
      }
    }

    // Blocked windows check
    if (limits.blockedWindows.length > 0 && dto.deliveryDate && dto.deliveryWindow) {
      const deliveryDate = new Date(dto.deliveryDate)
      const dayOfWeek = deliveryDate.getDay()
      const windowStartHour = this.parseWindowStartHour(dto.deliveryWindow)

      for (const blocked of limits.blockedWindows) {
        if (
          blocked.dayOfWeek === dayOfWeek &&
          windowStartHour >= blocked.startHour &&
          windowStartHour < blocked.endHour
        ) {
          violations.push({
            rule: 'window',
            message: 'الميعاد ده مقفول للطلبات الكبيرة',
          })
          break // one window violation is enough
        }
      }
    }

    return violations
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private parseWindowStartHour(deliveryWindow: string): number {
    // Format: "12:00–14:00" or "12:00-14:00"
    const match = /^(\d{1,2}):\d{2}/.exec(deliveryWindow)
    return match ? parseInt(match[1]!, 10) : 0
  }

  private parseScheduledFor(deliveryDate: string, deliveryWindow: string): Date {
    const startHour = this.parseWindowStartHour(deliveryWindow)
    const date = new Date(deliveryDate)
    date.setUTCHours(startHour, 0, 0, 0)
    return date
  }

  private formatAccount(account: {
    id: string
    companyName: string
    taxRef: string | null
    billingRef: string | null
    officeAddress: string
    contactPhone: string
    defaultNeighborhoodId: string
    limitsJson: unknown
    isActive: boolean
    createdAt: Date
    updatedAt: Date
    _count?: { members: number }
    members?: unknown[]
  }) {
    return {
      id: account.id,
      companyName: account.companyName,
      ...(account.taxRef !== null && { taxRef: account.taxRef }),
      ...(account.billingRef !== null && { billingRef: account.billingRef }),
      officeAddress: account.officeAddress,
      contactPhone: account.contactPhone,
      defaultNeighborhoodId: account.defaultNeighborhoodId,
      limits: account.limitsJson as CorporateLimits,
      isActive: account.isActive,
      memberCount: account._count?.members ?? (Array.isArray(account.members) ? account.members.length : 0),
      createdAt: account.createdAt.toISOString(),
      updatedAt: account.updatedAt.toISOString(),
    }
  }
}
