/**
 * AdminDriverIdentityController — Story 15-3: Admin Signed URL for Driver Documents
 *
 * GET /api/v1/admin/drivers/:driverId/id-document-url?type=national_id|selfie
 *
 * Generates a 15-minute signed read URL for the requested driver identity document
 * and writes a SignedUrlAuditLog entry for compliance tracking.
 *
 * Protected by AdminGuard (requires role='admin' Firebase claim).
 */
import {
  Controller,
  Get,
  Param,
  Query,
  Req,
  UseGuards,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common'
import { AdminGuard } from '../../common/guards/admin.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { PrismaService } from '../../prisma/prisma.service'
import { StorageService } from '../storage/storage.service'

/** Signed URL validity for admin views — 15 minutes (Story 15-3 AC2) */
const ADMIN_SIGNED_URL_MINUTES = 15

@Controller('admin/drivers')
@UseGuards(AdminGuard)
export class AdminDriverIdentityController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /**
   * GET /api/v1/admin/drivers/:driverId/id-document-url?type=national_id|selfie
   *
   * AC1: Returns a 15-minute signed read URL for the requested document type.
   * AC2: Writes a SignedUrlAuditLog entry (adminUserId, driverId, documentType, expiresAt).
   * AC3: 404 if driver not found; 400 if document not yet uploaded.
   */
  @Get(':driverId/id-document-url')
  async getIdDocumentUrl(
    @Param('driverId') driverId: string,
    @Query('type') type: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: { url: string; expiresAt: string } }> {
    if (type !== 'national_id' && type !== 'selfie') {
      throw new BadRequestException({
        message: 'type يجب أن يكون national_id أو selfie',
        code: 'INVALID_DOCUMENT_TYPE',
      })
    }

    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: { id: true, nationalIdObjectKey: true, selfieObjectKey: true },
    })
    if (!driver) {
      throw new NotFoundException({ message: 'السائق غير موجود', code: 'DRIVER_NOT_FOUND' })
    }

    const objectKey = type === 'national_id' ? driver.nationalIdObjectKey : driver.selfieObjectKey
    if (!objectKey) {
      throw new BadRequestException({
        message: 'المستند لم يُرفع بعد',
        code: 'DOCUMENT_NOT_UPLOADED',
      })
    }

    const generatedAt = new Date()
    const expiresAt = new Date(generatedAt.getTime() + ADMIN_SIGNED_URL_MINUTES * 60 * 1000)

    // Find admin User row from Firebase UID so we can FK into users table
    const adminUser = await this.prisma.user.findFirst({
      where: { id: req.user.uid },
      select: { id: true },
    })
    const adminUserId = adminUser?.id ?? req.user.uid

    const [signedUrl] = await Promise.all([
      this.storage.getSignedUrl(objectKey, ADMIN_SIGNED_URL_MINUTES),
      this.prisma.signedUrlAuditLog.create({
        data: {
          adminUserId,
          driverId: driver.id,
          documentType: type,
          generatedAt,
          expiresAt,
        },
      }),
    ])

    return { data: { url: signedUrl, expiresAt: expiresAt.toISOString() } }
  }
}
