/**
 * Orders Controller — Story 3.7: One-Tap Reorder + Story 4.1: Checkout Flow + Story 4.2: COD + Story 4.4: Cancellation + Story 4.5: Real-Time Tracking + Story 6.1: Driver Assignment + Story 6.2: Per-Merchant Pickup Confirmation + Story 6.3: Delivery Photo Confirmation + Story 7.1: Driver Identity Card + Story 7.4: First-Order DelightMoment Animation
 *
 * POST /api/v1/orders                                    — Create a new order (checkout)
 * POST /api/v1/orders/:orderId/reorder                   — Reorder a delivered order
 * POST /api/v1/orders/:orderId/confirm-cash-delivery     — Driver confirms COD delivery
 * POST /api/v1/orders/:orderId/cancel                    — Customer cancels a pending order
 * POST /api/v1/orders/:orderId/assign-driver             — Driver accepts assignment (Story 6.1)
 * POST /api/v1/orders/:orderId/pickup                    — Driver confirms per-merchant pickup (Story 6.2)
 * POST /api/v1/orders/:orderId/deliver                   — Driver submits delivery photo (Story 6.3)
 * POST /api/v1/orders/:orderId/delight-ack               — Customer acknowledges delight animation (Story 7.4)
 * GET  /api/v1/orders/:orderId                           — Order detail with COD info
 * GET  /api/v1/orders/:orderId/tracking                  — Live tracking state (Story 4.5 + 7.1)
 * GET  /api/v1/orders/:orderId/call-driver               — Masked call info (Story 7.1)
 * GET  /api/v1/customers/me/last-order/details           — Last order full details
 * GET  /api/v1/customers/me/first-order-eligible         — Check first-order coupon eligibility
 * GET  /api/v1/admin/orders/:orderId/delivery-photo      — Admin: signed delivery photo URL (Story 6.3)
 * POST /api/v1/orders/:orderId/rate                      — Customer rates delivery (Story 7.2)
 */
import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { memoryStorage } from 'multer'
import { OrdersService } from './orders.service'
import { CustomerGuard } from '../../common/guards/customer.guard'
import { DriverGuard } from '../../common/guards/driver.guard'
import { AdminGuard } from '../../common/guards/admin.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { CreateOrderDto } from './dto/create-order.dto'
import { ConfirmCashDeliveryDto } from './dto/confirm-cash-delivery.dto'
import { ConfirmPickupDto } from './dto/confirm-pickup.dto'
import { RateOrderDto } from './dto/rate-order.dto'

/** Max photo size for delivery confirmation: 10 MB */
const MAX_PHOTO_SIZE = 10 * 1024 * 1024

const deliveryPhotoUploadOptions = {
  storage: memoryStorage(),
  limits: { fileSize: MAX_PHOTO_SIZE },
  fileFilter: (
    _req: Express.Request,
    file: Express.Multer.File,
    cb: (error: Error | null, acceptFile: boolean) => void,
  ): void => {
    if (!file.mimetype.match(/^image\/(jpeg|png)$/)) {
      cb(new BadRequestException('Only JPEG or PNG images are accepted'), false)
    } else {
      cb(null, true)
    }
  },
}

@Controller()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  /**
   * POST /api/v1/orders — Create a new order from cart checkout.
   * AC2: Order submission endpoint.
   */
  @Post('orders')
  @UseGuards(CustomerGuard)
  async createOrder(
    @Body() dto: CreateOrderDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.ordersService.createOrder(dto, req.user.uid)
    return { data }
  }

  /**
   * Reorder a previously delivered order.
   * Returns available items, excluded items, and merchant substitutions.
   * AC2/AC3/AC4.
   */
  @Post('orders/:orderId/reorder')
  @UseGuards(CustomerGuard)
  async reorder(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.ordersService.reorder(
      orderId,
      req.user.uid,
      req.user.neighborhoodId,
    )
    return { data }
  }

  /**
   * Get full details of the customer's last delivered order.
   * AC8.
   */
  @Get('customers/me/last-order/details')
  @UseGuards(CustomerGuard)
  async getLastOrderDetail(@Req() req: AuthenticatedRequest) {
    const data = await this.ordersService.getLastOrderDetail(req.user.uid)
    return { data }
  }

  /**
   * GET /api/v1/customers/me/first-order-eligible
   * Check if customer is eligible for the first-order coupon.
   * Story 4.1 AC4.
   */
  @Get('customers/me/first-order-eligible')
  @UseGuards(CustomerGuard)
  async checkFirstOrderEligible(@Req() req: AuthenticatedRequest) {
    const eligible = await this.ordersService.isFirstOrder(req.user.uid)
    return { data: { eligible } }
  }

  /**
   * GET /api/v1/orders/:orderId
   * Get order detail with COD cash collection info.
   * Story 4.2 AC4.
   */
  @Get('orders/:orderId')
  @UseGuards(CustomerGuard)
  async getOrderDetail(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.ordersService.getOrderDetail(orderId, req.user.uid)
    return { data }
  }

  /**
   * POST /api/v1/orders/:orderId/confirm-cash-delivery
   * Driver confirms COD delivery and records cash collection.
   * Story 4.2 AC3.
   */
  @Post('orders/:orderId/confirm-cash-delivery')
  @UseGuards(DriverGuard)
  async confirmCashDelivery(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: ConfirmCashDeliveryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.ordersService.confirmCashDelivery(orderId, req.user.uid, dto)
    return { data }
  }

  /**
   * POST /api/v1/orders/:orderId/cancel
   * Customer cancels a pending order before any merchant accepts.
   * Returns 404 if order not found or not owned by customer.
   * Returns 409 if order is no longer in 'pending' status.
   * Story 4.4 AC3.
   */
  @Post('orders/:orderId/cancel')
  @UseGuards(CustomerGuard)
  async cancelOrder(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.ordersService.cancelOrder(orderId, req.user.uid)
    return { data }
  }

  /**
   * GET /api/v1/orders/:orderId/tracking
   * Live tracking state: status, ETA, driver info.
   * Returns 404 if order not found or not owned by customer.
   * Story 4.5 AC3, Story 7.1 AC5.
   */
  @Get('orders/:orderId/tracking')
  @UseGuards(CustomerGuard)
  async getOrderTracking(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.ordersService.getOrderTracking(orderId, req.user.uid)
    return { data }
  }

  /**
   * GET /api/v1/orders/:orderId/call-driver
   * Returns masked phone display and fallback note for calling the assigned driver.
   * Never exposes the driver's real phone number to the customer.
   * Story 7.1 AC2.
   */
  @Get('orders/:orderId/call-driver')
  @UseGuards(CustomerGuard)
  async getCallDriverInfo(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.ordersService.getCallDriverInfo(orderId, req.user.uid)
    return { data }
  }

  /**
   * POST /api/v1/orders/:orderId/assign-driver
   * Driver accepts an assignment and claims the order.
   * Validates driver status, verification, zone, and order readiness.
   * Emits driver:new_assignment via Socket.IO stub.
   * Story 6.1 AC3.
   */
  @Post('orders/:orderId/assign-driver')
  @UseGuards(DriverGuard)
  async assignDriver(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.ordersService.assignDriver(orderId, req.user.uid)
    return { data }
  }

  /**
   * POST /api/v1/orders/:orderId/pickup
   * Driver confirms individual merchant pickup.
   * Body: { merchantId: UUID }
   * Returns remaining stop count; transitions order to picked_up when last stop is confirmed.
   * Story 6.2 AC1, AC2, AC3.
   */
  @Post('orders/:orderId/pickup')
  @UseGuards(DriverGuard)
  async confirmPickup(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: ConfirmPickupDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.ordersService.confirmMerchantPickup(orderId, req.user.uid, dto.merchantId)
    return { data }
  }

  /**
   * POST /api/v1/orders/:orderId/deliver
   * Driver submits delivery photo proof.
   * Accepts multipart/form-data with field name 'photo' (JPEG or PNG, max 10 MB).
   * Uploads the photo to private storage and transitions the order to 'delivered'.
   * [DriverGuard]
   * Story 6.3 AC1, AC2, AC3, AC6.
   */
  @Post('orders/:orderId/deliver')
  @UseGuards(DriverGuard)
  @UseInterceptors(FileInterceptor('photo', deliveryPhotoUploadOptions))
  async deliverOrder(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @UploadedFile() photo: Express.Multer.File | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    if (!photo) {
      throw new BadRequestException({
        message: 'صورة التسليم مطلوبة',
        code: 'PHOTO_REQUIRED',
      })
    }
    const data = await this.ordersService.deliverOrder(
      orderId,
      req.user.uid,
      photo.buffer,
      photo.mimetype,
    )
    return { data }
  }

  /**
   * GET /api/v1/admin/orders/:orderId/delivery-photo
   * Returns a time-limited signed URL for the delivery photo of an order.
   * Returns { signedUrl: null, expiresAt: null } if no photo is on record.
   * [AdminGuard]
   * Story 6.3 AC4.
   */
  @Get('admin/orders/:orderId/delivery-photo')
  @UseGuards(AdminGuard)
  async getDeliveryPhoto(
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ) {
    const data = await this.ordersService.getAdminDeliveryPhoto(orderId)
    return { data }
  }

  /**
   * POST /api/v1/orders/:orderId/rate
   * Customer submits a one-tap emoji rating (1–5) after delivery.
   *
   * [CustomerGuard]
   * Story 7.2 AC2: saves rating and returns updated driver metrics.
   * Returns 404 if order not found or not owned by customer.
   * Returns 400 if order is not in 'delivered' status.
   * Returns 409 if order has already been rated.
   */
  @Post('orders/:orderId/rate')
  @UseGuards(CustomerGuard)
  async rateOrder(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Body() dto: RateOrderDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.ordersService.rateOrder(orderId, req.user.uid, dto)
    return { data }
  }

  /**
   * POST /api/v1/orders/:orderId/delight-ack
   * Customer acknowledges the first-order delight animation.
   * Sets the lifetime flag so the animation never replays.
   *
   * [CustomerGuard]
   * Story 7.4 AC2.
   */
  @Post('orders/:orderId/delight-ack')
  @UseGuards(CustomerGuard)
  async ackFirstOrderDelight(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.ordersService.ackFirstOrderDelight(orderId, req.user.uid)
    return { data }
  }
}
