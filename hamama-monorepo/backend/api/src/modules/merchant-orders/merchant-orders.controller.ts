/**
 * MerchantOrdersController — Story 5.2: Two-Button Merchant Interface
 *
 * Routes:
 *  GET  /merchant/orders/new       — fetch pending orders for this merchant
 *  GET  /merchant/orders/ready     — fetch accepted orders for this merchant
 *  POST /orders/:id/accept         — accept a pending order
 *  POST /orders/:id/mark-ready     — mark an accepted order as ready for pickup
 */
import { Controller, Get, Post, Param, UseGuards, Req } from '@nestjs/common'
import { MerchantGuard } from '../../common/guards/merchant.guard'
import { FirebaseAuthGuard, type AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { MerchantOrdersService } from './merchant-orders.service'

@Controller()
export class MerchantOrdersController {
  constructor(private readonly merchantOrdersService: MerchantOrdersService) {}

  /**
   * GET /merchant/me/status
   *
   * Returns { isActive, consentGiven } for the authenticated merchant user.
   * Protected by FirebaseAuthGuard only (NOT MerchantGuard) so that
   * pending (inactive) merchants can also call this endpoint.
   * Used by the merchant app to decide the initial screen after login.
   */
  @Get('merchant/me/status')
  @UseGuards(FirebaseAuthGuard)
  getMerchantStatus(@Req() req: AuthenticatedRequest) {
    return this.merchantOrdersService.getMerchantStatus(req.user.uid)
  }

  /**
   * AC7 — Fetch new (pending) orders for the authenticated merchant.
   */
  @Get('merchant/orders/new')
  @UseGuards(MerchantGuard)
  getNewOrders(@Req() req: AuthenticatedRequest) {
    return this.merchantOrdersService.getNewOrders(req.user.uid)
  }

  /**
   * AC8 — Fetch ready (accepted) orders for the authenticated merchant.
   */
  @Get('merchant/orders/ready')
  @UseGuards(MerchantGuard)
  getReadyOrders(@Req() req: AuthenticatedRequest) {
    return this.merchantOrdersService.getReadyOrders(req.user.uid)
  }

  /**
   * AC5 — Accept a pending order.
   */
  @Post('orders/:id/accept')
  @UseGuards(MerchantGuard)
  acceptOrder(@Req() req: AuthenticatedRequest, @Param('id') orderId: string) {
    return this.merchantOrdersService.acceptOrder(req.user.uid, orderId)
  }

  /**
   * AC6 — Mark an accepted order as ready for pickup.
   */
  @Post('orders/:id/mark-ready')
  @UseGuards(MerchantGuard)
  markOrderReady(@Req() req: AuthenticatedRequest, @Param('id') orderId: string) {
    return this.merchantOrdersService.markOrderReady(req.user.uid, orderId)
  }
}
