/**
 * PolicyContentService — Story 15-7: Failed Delivery Policy content management
 *
 * Public:
 *   getPublishedPolicy(key)  — returns latest published PolicyContent for key
 *
 * Admin:
 *   listAllPolicies()        — all policies (all versions including drafts)
 *   createPolicy(dto)        — create new draft
 *   updatePolicy(id, dto)    — update an unpublished draft
 *   publishPolicy(id)        — publish: sets publishedAt, archives previous published version
 *
 * Internal:
 *   attachPolicyToOrder(orderId, key)  — called by OrdersService at order creation
 */
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type { PolicyContent } from '@prisma/client'

export interface CreatePolicyDto {
  key: string
  title: string
  bodyAr: string
  summaryAr: string
  version: string
}

export interface UpdatePolicyDto {
  title?: string
  bodyAr?: string
  summaryAr?: string
  version?: string
}

@Injectable()
export class PolicyContentService {
  private readonly logger = new Logger(PolicyContentService.name)

  constructor(private readonly prisma: PrismaService) {}

  // ─── Public ──────────────────────────────────────────────────────────────

  /**
   * Returns the latest published PolicyContent for the given key.
   * Used by GET /api/v1/policy/:key (public, no auth).
   * Throws 404 if no published version exists.
   */
  async getPublishedPolicy(key: string): Promise<PolicyContent> {
    const policy = await this.prisma.policyContent.findFirst({
      where: {
        key,
        publishedAt: { not: null },
        archivedAt: null,
      },
      orderBy: { publishedAt: 'desc' },
    })
    if (!policy) {
      throw new NotFoundException({
        message: `لا توجد سياسة منشورة للمفتاح: ${key}`,
        code: 'POLICY_NOT_FOUND',
      })
    }
    return policy
  }

  // ─── Admin ───────────────────────────────────────────────────────────────

  async listAllPolicies(): Promise<PolicyContent[]> {
    return this.prisma.policyContent.findMany({
      orderBy: [{ key: 'asc' }, { createdAt: 'desc' }],
    })
  }

  async createPolicy(dto: CreatePolicyDto): Promise<PolicyContent> {
    if (!dto.key?.trim()) {
      throw new BadRequestException({ message: 'key مطلوب', code: 'VALIDATION_ERROR' })
    }
    if (!dto.bodyAr?.trim()) {
      throw new BadRequestException({ message: 'نص السياسة مطلوب', code: 'VALIDATION_ERROR' })
    }
    if (!dto.summaryAr?.trim()) {
      throw new BadRequestException({ message: 'ملخص السياسة مطلوب', code: 'VALIDATION_ERROR' })
    }
    return this.prisma.policyContent.create({
      data: {
        key: dto.key.trim(),
        title: dto.title.trim(),
        bodyAr: dto.bodyAr.trim(),
        summaryAr: dto.summaryAr.trim(),
        version: dto.version.trim(),
        // publishedAt = null → starts as draft
      },
    })
  }

  async updatePolicy(id: string, dto: UpdatePolicyDto): Promise<PolicyContent> {
    const existing = await this.prisma.policyContent.findUnique({ where: { id } })
    if (!existing) {
      throw new NotFoundException({ message: 'السياسة غير موجودة', code: 'POLICY_NOT_FOUND' })
    }
    if (existing.publishedAt !== null) {
      throw new BadRequestException({
        message: 'لا يمكن تعديل سياسة منشورة — أنشئ نسخة جديدة',
        code: 'POLICY_ALREADY_PUBLISHED',
      })
    }
    return this.prisma.policyContent.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.bodyAr !== undefined && { bodyAr: dto.bodyAr }),
        ...(dto.summaryAr !== undefined && { summaryAr: dto.summaryAr }),
        ...(dto.version !== undefined && { version: dto.version }),
      },
    })
  }

  /**
   * Publishes a draft policy:
   * 1. Archives the currently published version (same key)
   * 2. Sets publishedAt on the draft being published
   */
  async publishPolicy(id: string): Promise<PolicyContent> {
    const policy = await this.prisma.policyContent.findUnique({ where: { id } })
    if (!policy) {
      throw new NotFoundException({ message: 'السياسة غير موجودة', code: 'POLICY_NOT_FOUND' })
    }
    if (policy.publishedAt !== null) {
      throw new BadRequestException({
        message: 'هذه السياسة منشورة بالفعل',
        code: 'POLICY_ALREADY_PUBLISHED',
      })
    }

    const now = new Date()

    // Run in a transaction: archive old + publish new
    const [, published] = await this.prisma.$transaction([
      // Archive the currently active version for this key (if any)
      this.prisma.policyContent.updateMany({
        where: {
          key: policy.key,
          publishedAt: { not: null },
          archivedAt: null,
          id: { not: id },
        },
        data: { archivedAt: now },
      }),
      // Publish the draft
      this.prisma.policyContent.update({
        where: { id },
        data: { publishedAt: now },
      }),
    ])

    this.logger.log(`Policy published: key=${policy.key} id=${id} version=${policy.version}`)
    return published
  }

  // ─── Internal ────────────────────────────────────────────────────────────

  /**
   * Called by OrdersService.createOrder() to:
   * 1. Find the currently published policy for the key
   * 2. Set order.policyVersionId
   * 3. Create PolicyAcceptanceLog record
   *
   * Called INSIDE the Prisma transaction for order creation.
   * Returns the policyContentId (or null if no published policy exists).
   */
  async getPublishedPolicyIdForKey(key: string): Promise<string | null> {
    const policy = await this.prisma.policyContent.findFirst({
      where: {
        key,
        publishedAt: { not: null },
        archivedAt: null,
      },
      select: { id: true },
      orderBy: { publishedAt: 'desc' },
    })
    return policy?.id ?? null
  }
}
