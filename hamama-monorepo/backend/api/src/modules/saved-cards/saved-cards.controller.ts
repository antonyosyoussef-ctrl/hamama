/**
 * SavedCardsController — Story 13-3: Meeza Card & Saved Card Payments
 *
 * POST /api/v1/payments/card/initiate      — Initiate card payment via Paymob iframe
 * POST /api/v1/payments/card/webhook       — Paymob webhook for card payment + token save
 * POST /api/v1/payments/card/charge-saved  — Charge a saved card (one-tap)
 * GET  /api/v1/saved-cards                 — List saved cards for customer
 * DELETE /api/v1/saved-cards/:id           — Delete (soft) a saved card
 */
import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  BadRequestException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common'
import { SavedCardsService } from './saved-cards.service'
import { CustomerGuard } from '../../common/guards/customer.guard'
import { PaymobIpGuard } from '../payments/guards/paymob-ip.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { IsString, IsUUID, IsBoolean, IsOptional } from 'class-validator'

class InitiateCardPaymentDto {
  @IsUUID()
  orderId!: string

  @IsBoolean()
  @IsOptional()
  saveCard?: boolean
}

class ChargeSavedCardDto {
  @IsUUID()
  orderId!: string

  @IsUUID()
  savedCardId!: string
}

@Controller('payments/card')
export class CardPaymentController {
  private readonly logger = new Logger(CardPaymentController.name)

  constructor(private readonly savedCardsService: SavedCardsService) {}

  @Post('initiate')
  @UseGuards(CustomerGuard)
  async initiateCardPayment(
    @Body() dto: InitiateCardPaymentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.savedCardsService.initiateCardPayment(
      req.user.uid,
      dto.orderId,
      dto.saveCard ?? false,
    )
    return { data }
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @UseGuards(PaymobIpGuard)
  async handleCardWebhook(
    @Body() body: Record<string, unknown>,
    @Query('hmac') hmac: string | undefined,
  ) {
    if (!hmac) {
      throw new BadRequestException({ message: 'Missing hmac signature', code: 'MISSING_HMAC' })
    }
    try {
      await this.savedCardsService.handleCardWebhook(body, hmac)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg === 'HMAC_INVALID' || (err as { code?: string })?.code === 'HMAC_INVALID') {
        throw new UnauthorizedException({ message: 'Invalid webhook signature', code: 'INVALID_HMAC' })
      }
      throw err
    }
    return { data: { received: true } }
  }

  @Post('charge-saved')
  @UseGuards(CustomerGuard)
  async chargeSavedCard(
    @Body() dto: ChargeSavedCardDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.savedCardsService.chargeSavedCard(
      req.user.uid,
      dto.orderId,
      dto.savedCardId,
    )
    return { data }
  }
}

@Controller('saved-cards')
@UseGuards(CustomerGuard)
export class SavedCardsController {
  constructor(private readonly savedCardsService: SavedCardsService) {}

  @Get()
  async getSavedCards(@Req() req: AuthenticatedRequest) {
    const cards = await this.savedCardsService.getSavedCards(req.user.uid)
    return { data: { cards } }
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteSavedCard(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.savedCardsService.deleteSavedCard(req.user.uid, id)
  }
}
