/**
 * Corporate Repository — Story 12.4: B2B Corporate Catering
 *
 * Thin data-access layer over Prisma for corporate account operations.
 */
import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type { CreateCorporateAccountDto, UpdateCorporateAccountDto } from './dto/create-corporate-account.dto'
import type { InviteMemberDto } from './dto/invite-member.dto'
import type { CorporateLimits } from '@hamama/shared-types'

@Injectable()
export class CorporateRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Account CRUD ─────────────────────────────────────────────────────────

  async createAccount(dto: CreateCorporateAccountDto) {
    return this.prisma.corporateAccount.create({
      data: {
        companyName: dto.companyName,
        taxRef: dto.taxRef ?? null,
        billingRef: dto.billingRef ?? null,
        officeAddress: dto.officeAddress,
        contactPhone: dto.contactPhone,
        defaultNeighborhoodId: dto.defaultNeighborhoodId,
        limitsJson: dto.limits as unknown as object,
      },
      include: { members: true },
    })
  }

  async updateAccount(id: string, dto: UpdateCorporateAccountDto) {
    return this.prisma.corporateAccount.update({
      where: { id },
      data: {
        ...(dto.companyName !== undefined && { companyName: dto.companyName }),
        ...(dto.taxRef !== undefined && { taxRef: dto.taxRef }),
        ...(dto.billingRef !== undefined && { billingRef: dto.billingRef }),
        ...(dto.officeAddress !== undefined && { officeAddress: dto.officeAddress }),
        ...(dto.contactPhone !== undefined && { contactPhone: dto.contactPhone }),
        ...(dto.defaultNeighborhoodId !== undefined && { defaultNeighborhoodId: dto.defaultNeighborhoodId }),
        ...(dto.limits !== undefined && { limitsJson: dto.limits as unknown as object }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
      },
      include: { _count: { select: { members: true } } },
    })
  }

  async findAllAccounts() {
    return this.prisma.corporateAccount.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { members: true } } },
    })
  }

  async findAccountById(id: string) {
    return this.prisma.corporateAccount.findUnique({
      where: { id },
      include: { _count: { select: { members: true } } },
    })
  }

  // ─── Member Management ────────────────────────────────────────────────────

  async findUserByPhone(phone: string) {
    return this.prisma.user.findUnique({
      where: { phone },
      select: { id: true, phone: true, role: true },
    })
  }

  async inviteMember(corporateAccountId: string, customerId: string, role: string) {
    return this.prisma.corporateMember.create({
      data: { corporateAccountId, customerId, role },
      include: { customer: { select: { id: true, phone: true } } },
    })
  }

  async findMemberByCustomer(customerId: string) {
    return this.prisma.corporateMember.findMany({
      where: { customerId, acceptedAt: { not: null } },
      include: {
        corporateAccount: {
          include: { _count: { select: { members: true } } },
        },
      },
    })
  }

  async findConfirmedMember(customerId: string, corporateAccountId: string) {
    return this.prisma.corporateMember.findFirst({
      where: { customerId, corporateAccountId, acceptedAt: { not: null } },
    })
  }

  // ─── Order Creation ────────────────────────────────────────────────────────

  async createCorporateOrder(params: {
    customerId: string
    neighborhoodId: string
    paymentMethod: string
    totalAmount: number
    deliveryFee: number
    deliveryAddressId: string
    corporateAccountId: string
    deliveryWindow: string
    participantCount: number
    scheduledFor: Date
    items: Array<{
      productId: string
      merchantId: string
      quantity: number
      unitPrice: number
      productName: string
      neighborhoodId: string
    }>
  }) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          customerId: params.customerId,
          neighborhoodId: params.neighborhoodId,
          paymentMethod: params.paymentMethod,
          totalAmount: params.totalAmount,
          deliveryFee: params.deliveryFee,
          deliveryAddressId: params.deliveryAddressId,
          corporateAccountId: params.corporateAccountId,
          deliveryWindow: params.deliveryWindow,
          participantCount: params.participantCount,
          items: {
            create: params.items,
          },
        },
      })

      // Reuse ScheduledOrder infrastructure (Story 11.2)
      await tx.scheduledOrder.create({
        data: {
          userId: params.customerId,
          cartSnapshot: params.items as unknown as object,
          deliveryAddress: { id: params.deliveryAddressId } as unknown as object,
          paymentMethod: params.paymentMethod,
          scheduledFor: params.scheduledFor,
          isRecurring: false,
          triggeredOrderId: order.id,
          status: 'triggered', // Already triggered — order is created immediately
        },
      })

      return order
    })
  }

  // ─── Audit Logging ────────────────────────────────────────────────────────

  async writeAuditLog(params: {
    action: string
    entityType: string
    entityId: string
    performedBy: string
    notes?: string
  }) {
    return this.prisma.auditLog.create({
      data: {
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        performedBy: params.performedBy,
        notes: params.notes ?? null,
      },
    })
  }
}
