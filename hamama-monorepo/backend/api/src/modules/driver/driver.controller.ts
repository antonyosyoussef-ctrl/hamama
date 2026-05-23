/**
 * DriverController — Story 2.3: Driver Identity Verification Upload
 *                     Story 6.4: Instant Cashout to Vodafone Cash
 *                     Story 6.5: Driver Earnings Dashboard
 *                     Story 6.6: Star Driver Badge & Performance Visibility
 *                     Story 6.7: VIP Driver Tier & Progression Screen
 *                     Story 15-3: Presigned URL upload for national ID + selfie
 *
 * Routes (all under global prefix /api/v1):
 *   POST /api/v1/driver/me/verification
 *   POST /api/v1/driver/id-upload/presign
 *   POST /api/v1/driver/id-upload/confirm
 *   GET  /api/v1/driver/me/wallet
 *   POST /api/v1/driver/me/cashout
 *   GET  /api/v1/driver/me/earnings
 *   GET  /api/v1/driver/me/profile
 *   GET  /api/v1/driver/me/tier-progress
 */
import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  Req,
  BadRequestException,
  HttpCode,
  HttpStatus,
  Query,
} from '@nestjs/common'
import { FileFieldsInterceptor } from '@nestjs/platform-express'
import { diskStorage } from 'multer'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import * as crypto from 'crypto'
import { DriverService } from './driver.service'
import { DriverGuard } from '../../common/guards/driver.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import type { DriverWalletBalance, DriverCashoutResponse, DriverEarningsResponse, DriverEarningsPeriod, DriverTier, StarDriverBadge, DriverTierProgressResponse } from '@hamama/shared-types'

// 10 MB max per file — sufficient for high-quality phone photos
const MAX_FILE_SIZE = 10 * 1024 * 1024

/**
 * Magic-byte signatures for accepted image formats.
 * Validates actual file content rather than the client-supplied MIME type.
 */
const IMAGE_MAGIC_BYTES: Array<{ signature: Buffer; mime: string }> = [
  { signature: Buffer.from([0xff, 0xd8, 0xff]), mime: 'image/jpeg' }, // JPEG
  { signature: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), mime: 'image/png' }, // PNG
]

/**
 * Read the first N bytes from a file to validate its magic-byte signature.
 * Throws BadRequestException when the file's signature does not match any accepted format.
 */
function validateImageMagicBytes(filePath: string, fieldName: string): void {
  const maxSignatureLength = Math.max(...IMAGE_MAGIC_BYTES.map((m) => m.signature.length))
  const fd = fs.openSync(filePath, 'r')
  const header = Buffer.alloc(maxSignatureLength)
  try {
    fs.readSync(fd, header, 0, maxSignatureLength, 0)
  } finally {
    fs.closeSync(fd)
  }
  const isValid = IMAGE_MAGIC_BYTES.some((m) => header.slice(0, m.signature.length).equals(m.signature))
  if (!isValid) {
    throw new BadRequestException({
      message: `${fieldName}: يجب أن يكون الملف صورة JPEG أو PNG صحيحة`,
      code: 'INVALID_FILE_SIGNATURE',
    })
  }
}

/** Multer file upload interceptor options — streams incoming bytes to OS temp dir */
const uploadOptions = {
  storage: diskStorage({
    destination: os.tmpdir(),
    filename: (_req, _file, cb) => {
      // Random name to avoid collisions; extension is irrelevant (validated by magic bytes)
      cb(null, `hamama-upload-${crypto.randomUUID()}`)
    },
  }),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (
    _req: Express.Request,
    file: Express.Multer.File,
    cb: (error: Error | null, acceptFile: boolean) => void,
  ): void => {
    // First-pass check on client-supplied MIME type (fast rejection of clearly wrong types)
    if (!file.mimetype.match(/^image\/(jpeg|png)$/)) {
      cb(new BadRequestException('Only JPEG or PNG images are accepted'), false)
    } else {
      cb(null, true)
    }
  },
}

@Controller('driver')
@UseGuards(DriverGuard)
export class DriverController {
  constructor(private readonly driverService: DriverService) {}

  /**
   * POST /api/v1/driver/me/verification
   *
   * Accepts multipart/form-data with two image fields:
   *   - nationalId: front of National ID (rear camera)
   *   - selfie: live selfie (front camera)
   *
   * Uploads both to private Firebase Storage.
   * Updates Driver record: nationalIdObjectKey, selfieObjectKey, is_verified=false.
   * Returns { data: { submitted: true } } on success.
   *
   * AC1: Photos captured and uploaded to private bucket
   * AC2: is_verified set to false; driver sees waiting screen
   * AC3: Files stored privately — only signed URLs for access
   */
  @Post('me/verification')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'nationalId', maxCount: 1 },
        { name: 'selfie', maxCount: 1 },
      ],
      uploadOptions,
    ),
  )
  async submitVerification(
    @UploadedFiles()
    files: { nationalId?: Express.Multer.File[]; selfie?: Express.Multer.File[] },
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: { submitted: boolean } }> {
    const nationalIdFile = files.nationalId?.[0]
    const selfieFile = files.selfie?.[0]

    if (!nationalIdFile) {
      throw new BadRequestException({
        message: 'صورة بطاقة الهوية مطلوبة',
        code: 'NATIONAL_ID_REQUIRED',
      })
    }

    if (!selfieFile) {
      throw new BadRequestException({
        message: 'السيلفي مطلوب',
        code: 'SELFIE_REQUIRED',
      })
    }

    // Second-pass validation: check actual file magic bytes (prevents MIME-type spoofing)
    try {
      validateImageMagicBytes(nationalIdFile.path, 'nationalId')
      validateImageMagicBytes(selfieFile.path, 'selfie')
    } catch (err) {
      // Clean up temp files before rethrowing
      fs.rmSync(nationalIdFile.path, { force: true })
      fs.rmSync(selfieFile.path, { force: true })
      throw err
    }

    const result = await this.driverService.submitVerification(
      req.user.uid,
      nationalIdFile.path,
      nationalIdFile.mimetype,
      selfieFile.path,
      selfieFile.mimetype,
    )

    return { data: result }
  }

  /**
   * GET /api/v1/driver/me/wallet
   *
   * Returns driver wallet balance and masked Vodafone Cash phone.
   * AC1: Shows balance and Vodafone Cash number on file.
   */
  @Get('me/wallet')
  @HttpCode(HttpStatus.OK)
  async getWallet(
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: DriverWalletBalance }> {
    const result = await this.driverService.getWalletBalance(req.user.uid)
    return { data: result }
  }

  /**
   * POST /api/v1/driver/me/cashout
   *
   * Initiates instant cashout to Vodafone Cash.
   * AC2: Validates driver identity, balance, and cashout eligibility.
   * AC6: Idempotency key prevents duplicate payouts.
   */
  @Post('me/cashout')
  @HttpCode(HttpStatus.OK)
  async requestCashout(
    @Body() body: { idempotencyKey: string },
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: DriverCashoutResponse }> {
    if (!body.idempotencyKey || typeof body.idempotencyKey !== 'string') {
      throw new BadRequestException({
        message: 'idempotencyKey مطلوب',
        code: 'IDEMPOTENCY_KEY_REQUIRED',
      })
    }
    const result = await this.driverService.requestCashout(req.user.uid, body.idempotencyKey)
    return { data: result }
  }

  /**
   * GET /api/v1/driver/me/earnings?period=today|week|month&page=1&pageSize=20
   *
   * Returns aggregated earnings summary + paginated delivered order list.
   * AC1: Three period tabs — today / week / month.
   * AC2: Summary metrics — completedOrders, periodEGP, totalDistanceKm, availableBalanceEGP.
   * AC3: Paginated order rows with per-order earnings, timestamp, route summary.
   * AC4: Order detail fields (pickup/delivery location, values, distance, timestamp).
   * AC5: availableBalanceEGP is current wallet balance used for cashout CTA.
   */
  @Get('me/earnings')
  @HttpCode(HttpStatus.OK)
  async getEarnings(
    @Query('period') period: string,
    @Query('page') page: string,
    @Query('pageSize') pageSize: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: DriverEarningsResponse }> {
    const validPeriods: DriverEarningsPeriod[] = ['today', 'week', 'month']
    const safePeriod: DriverEarningsPeriod = validPeriods.includes(period as DriverEarningsPeriod)
      ? (period as DriverEarningsPeriod)
      : 'today'

    const pageNum = parseInt(page, 10) || 1
    const pageSizeNum = parseInt(pageSize, 10) || 20

    const result = await this.driverService.getEarnings(req.user.uid, safePeriod, pageNum, pageSizeNum)
    return { data: result }
  }

  /**
   * GET /api/v1/driver/me/profile
   *
   * Returns the driver's tier and badge visibility.
   * AC2: Badge is visible when tier === 'star' or 'vip'.
   */
  @Get('me/profile')
  @HttpCode(HttpStatus.OK)
  async getProfile(
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: { tier: DriverTier; badge: StarDriverBadge } }> {
    const result = await this.driverService.getDriverProfile(req.user.uid)
    return { data: result }
  }

  /**
   * GET /api/v1/driver/me/tier-progress
   *
   * Returns full tier-progression metrics for the مستواك كسائق screen.
   * AC1–3: Current tier, rating metrics, completion rate, tenure, and next-tier gaps.
   */
  @Get('me/tier-progress')
  @HttpCode(HttpStatus.OK)
  async getTierProgress(
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: DriverTierProgressResponse }> {
    const result = await this.driverService.getTierProgress(req.user.uid)
    return { data: result }
  }

  /**
   * POST /api/v1/driver/id-upload/presign
   *
   * Story 15-3 AC4: Returns two 5-minute presigned PUT URLs (national ID + selfie).
   * The driver app PUTs raw image bytes directly to GCS using these URLs.
   * After both uploads succeed, call POST /driver/id-upload/confirm.
   */
  @Post('id-upload/presign')
  @HttpCode(HttpStatus.OK)
  async getIdUploadPresignedUrls(
    @Req() req: AuthenticatedRequest,
  ): Promise<{
    data: {
      nationalIdUploadUrl: string
      selfieUploadUrl: string
      nationalIdObjectKey: string
      selfieObjectKey: string
    }
  }> {
    const result = await this.driverService.getIdUploadPresignedUrls(req.user.uid)
    return { data: result }
  }

  /**
   * POST /api/v1/driver/id-upload/confirm
   *
   * Story 15-3 AC5: Driver calls this after completing both GCS PUTs.
   * Persists the object keys and resets is_verified = false pending admin review.
   */
  @Post('id-upload/confirm')
  @HttpCode(HttpStatus.OK)
  async confirmIdUpload(
    @Req() req: AuthenticatedRequest,
  ): Promise<{ data: { submitted: boolean } }> {
    const result = await this.driverService.confirmIdUpload(req.user.uid)
    return { data: result }
  }
}
