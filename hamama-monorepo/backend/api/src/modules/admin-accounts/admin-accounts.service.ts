/**
 * AdminAccountsService — Story 9.3: Account Activation & Deactivation
 *
 * Provides:
 *   searchByPhone()  — search for any user account by phone number
 *   deactivate()     — suspend account, revoke Firebase tokens, write audit log
 *   reactivate()     — restore account to active, write audit log
 */
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { FirebaseService } from '../../firebase/firebase.service'
import type {
  AdminAccountSearchResult,
  AccountStatusUpdateResponse,
} from '@hamama/shared-types'
import type { AccountStatusUpdateDto } from './dto/account-status-update.dto'
import type { AccountStatusEnum } from '@prisma/client'

@Injectable()
export class AdminAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly firebase: FirebaseService,
  ) {}

  // ─── AC1: Search by phone ───────────────────────────────────────────────────

  async searchByPhone(phone: string): Promise<AdminAccountSearchResult> {
    const user = await this.prisma.user.findUnique({
      where: { phone },
      include: {
        merchant: { select: { name: true } },
        driver: { select: { firstName: true } },
      },
    })

    if (!user) {
      throw new NotFoundException({
        message: 'لم يتم إيجاد حساب بهذا الرقم',
        code: 'USER_NOT_FOUND',
      })
    }

    return this.mapUserToSearchResult(user)
  }

  // ─── AC2: Deactivate (suspend) ──────────────────────────────────────────────

  async deactivate(
    targetUid: string,
    adminUserId: string,
    dto: AccountStatusUpdateDto,
  ): Promise<AccountStatusUpdateResponse> {
    const user = await this.findUserByFirebaseUid(targetUid)

    // AC6: Block self-deactivation
    if (user.id === adminUserId) {
      throw new ForbiddenException({
        message: 'لا يمكن للأدمن تعطيل حسابه الخاص',
        code: 'SELF_DEACTIVATION_FORBIDDEN',
      })
    }

    if (user.accountStatus === 'suspended') {
      throw new BadRequestException({
        message: 'الحساب معطّل بالفعل',
        code: 'ALREADY_SUSPENDED',
      })
    }

    const previousStatus = user.accountStatus as string

    // Revoke Firebase refresh tokens (AC2) — must happen before DB update
    await this.firebase.revokeRefreshTokens(user.phone)

    const [updatedUser, auditEntry] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { accountStatus: 'suspended' as AccountStatusEnum },
      }),
      this.prisma.auditLog.create({
        data: {
          action: 'account_deactivated',
          entityType: 'user',
          entityId: user.id,
          performedBy: adminUserId,
          notes: `[${previousStatus} → suspended] reason=${dto.reason}${dto.note ? ` | ${dto.note}` : ''}`,
        },
      }),
    ])

    return {
      uid: targetUid,
      previousStatus: previousStatus as 'active' | 'suspended' | 'pending',
      newStatus: updatedUser.accountStatus as 'active' | 'suspended' | 'pending',
      auditLogId: auditEntry.id,
    }
  }

  // ─── AC3: Reactivate ────────────────────────────────────────────────────────

  async reactivate(
    targetUid: string,
    adminUserId: string,
    dto: AccountStatusUpdateDto,
  ): Promise<AccountStatusUpdateResponse> {
    const user = await this.findUserByFirebaseUid(targetUid)

    if (user.accountStatus !== 'suspended') {
      throw new BadRequestException({
        message: 'الحساب ليس معطّلاً',
        code: 'NOT_SUSPENDED',
      })
    }

    const previousStatus = user.accountStatus as string

    const [updatedUser, auditEntry] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { accountStatus: 'active' as AccountStatusEnum },
      }),
      this.prisma.auditLog.create({
        data: {
          action: 'account_reactivated',
          entityType: 'user',
          entityId: user.id,
          performedBy: adminUserId,
          notes: `[${previousStatus} → active] reason=${dto.reason}${dto.note ? ` | ${dto.note}` : ''}`,
        },
      }),
    ])

    return {
      uid: targetUid,
      previousStatus: previousStatus as 'active' | 'suspended' | 'pending',
      newStatus: updatedUser.accountStatus as 'active' | 'suspended' | 'pending',
      auditLogId: auditEntry.id,
    }
  }

  // ─── Private helpers ────────────────────────────────────────────────────────

  private async findUserByFirebaseUid(uid: string) {
    // Firebase UID is stored as the `phone`-indexed user; we look up via the
    // phone stored in the Firebase custom token. In this codebase the user
    // record `id` (UUID) is the internal PK while the Firebase UID equals
    // the user's phone (minted during OTP verification).
    // We search by phone (= Firebase uid mapping) OR by DB id for robustness.
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { phone: uid },
          { id: uid.match(/^[0-9a-f-]{36}$/i) ? uid : undefined },
        ],
      },
      include: {
        merchant: { select: { name: true } },
        driver: { select: { firstName: true } },
      },
    })

    if (!user) {
      throw new NotFoundException({
        message: 'الحساب غير موجود',
        code: 'USER_NOT_FOUND',
      })
    }

    return user
  }

  private mapUserToSearchResult(
    user: Awaited<ReturnType<typeof this.prisma.user.findUnique>> & {
      merchant?: { name: string } | null
      driver?: { firstName: string } | null
    },
  ): AdminAccountSearchResult {
    if (!user) throw new NotFoundException()
    return {
      id: user.id,
      uid: user.phone, // Firebase UID = phone in this codebase
      phone: user.phone,
      role: user.role as AdminAccountSearchResult['role'],
      accountStatus: user.accountStatus as AdminAccountSearchResult['accountStatus'],
      createdAt: user.createdAt.toISOString(),
      merchantName: user.merchant?.name ?? undefined,
      driverName: user.driver?.firstName ?? undefined,
    }
  }
}
