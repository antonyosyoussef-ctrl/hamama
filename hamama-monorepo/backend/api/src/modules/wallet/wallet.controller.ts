/**
 * Wallet Controller — Story 12.5: Hamama Pay Wallet Ledger & Top-Up
 *
 * GET  /api/v1/wallet/me                     — balance + last N transactions
 * POST /api/v1/wallet/top-up                 — initiate Paymob top-up session
 * GET  /api/v1/wallet/transactions           — cursor-paginated history
 */
import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Req,
  UseGuards,
  ParseIntPipe,
  DefaultValuePipe,
  Optional,
} from '@nestjs/common'
import { WalletService } from './wallet.service'
import { TopUpDto } from './dto/wallet.dto'
import { CustomerGuard } from '../../common/guards/customer.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'

@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  /**
   * GET /api/v1/wallet/me
   * Returns current balance + last 20 transactions.
   */
  @Get('me')
  @UseGuards(CustomerGuard)
  async getWallet(@Req() req: AuthenticatedRequest) {
    const data = await this.walletService.getWallet(req.user.uid)
    return { data }
  }

  /**
   * POST /api/v1/wallet/top-up
   * Initiate a Hamama Pay top-up via Paymob iframe.
   * Returns { paymobIframeUrl, internalRef }.
   */
  @Post('top-up')
  @UseGuards(CustomerGuard)
  async initiateTopUp(
    @Body() dto: TopUpDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.walletService.initiateTopUp(req.user.uid, dto.amountEgp)
    return { data }
  }

  /**
   * GET /api/v1/wallet/transactions?limit=50&cursor=...
   * Cursor-paginated transaction history.
   */
  @Get('transactions')
  @UseGuards(CustomerGuard)
  async getTransactions(
    @Req() req: AuthenticatedRequest,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('cursor') @Optional() cursor?: string,
  ) {
    const data = await this.walletService.getTransactions(req.user.uid, limit, cursor)
    return { data }
  }
}
