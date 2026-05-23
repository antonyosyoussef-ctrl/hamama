import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { FirebaseAuthGuard, type AuthenticatedRequest } from './firebase-auth.guard'
import { FirebaseService } from '../../firebase/firebase.service'
import { PrismaService } from '../../prisma/prisma.service'

/**
 * MerchantGuard — Story 2.4 update
 *
 * Extends the base role check with an is_active check from the DB.
 * Inactive merchants (pending admin approval) receive 403 MERCHANT_INACTIVE.
 * This prevents bypassing the approval flow via direct API calls.
 */
@Injectable()
export class MerchantGuard extends FirebaseAuthGuard implements CanActivate {
  private readonly merchantPrisma: PrismaService

  constructor(
    firebaseService: FirebaseService,
    prisma: PrismaService,
  ) {
    super(firebaseService, prisma)
    this.merchantPrisma = prisma
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    await super.canActivate(context)

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    if (request.user.role !== 'merchant') {
      throw new ForbiddenException({
        message: 'Forbidden',
        code: 'FORBIDDEN',
      })
    }

    // Story 2.4: Check is_active — inactive merchants cannot access merchant API
    const merchant = await this.merchantPrisma.merchant.findFirst({
      where: { user: { id: request.user.uid } },
      select: { isActive: true },
    })

    if (!merchant || !merchant.isActive) {
      throw new ForbiddenException({
        message: 'حسابك في انتظار موافقة الإدارة',
        code: 'MERCHANT_INACTIVE',
      })
    }

    return true
  }
}
