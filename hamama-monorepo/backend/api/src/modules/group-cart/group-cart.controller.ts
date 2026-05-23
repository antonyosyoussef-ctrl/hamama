/**
 * GroupCartController — Story 11.3: Group Order — Shared Cart with Friends
 *
 * Routes:
 *   POST   /api/v1/group-cart                          — create session
 *   GET    /api/v1/group-cart/:token                   — get current state
 *   POST   /api/v1/group-cart/:token/join              — join as participant
 *   POST   /api/v1/group-cart/:token/items             — add item
 *   DELETE /api/v1/group-cart/:token/items/:itemId     — remove own item
 *   POST   /api/v1/group-cart/:token/checkout          — creator checkout
 */
import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common'
import { GroupCartService } from './group-cart.service'
import { AddGroupCartItemDto } from './dto/add-group-cart-item.dto'
import { GroupCartCheckoutDto } from './dto/group-cart-checkout.dto'
import { CustomerGuard } from '../../common/guards/customer.guard'
import { CurrentUser } from '../../common/decorators/current-user.decorator'

@Controller('group-cart')
@UseGuards(CustomerGuard)
export class GroupCartController {
  constructor(private readonly service: GroupCartService) {}

  /** POST /api/v1/group-cart — create a new group cart session */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@CurrentUser('uid') userId: string) {
    return this.service.createCart(userId)
  }

  /** GET /api/v1/group-cart/:token — get current group cart state */
  @Get(':token')
  getCart(@Param('token', ParseUUIDPipe) token: string) {
    return this.service.getCart(token)
  }

  /** POST /api/v1/group-cart/:token/join — join as participant */
  @Post(':token/join')
  @HttpCode(HttpStatus.OK)
  join(
    @Param('token', ParseUUIDPipe) token: string,
    @CurrentUser('uid') userId: string,
  ) {
    return this.service.joinCart(token, userId)
  }

  /** POST /api/v1/group-cart/:token/items — add an item (must be participant) */
  @Post(':token/items')
  @HttpCode(HttpStatus.CREATED)
  addItem(
    @Param('token', ParseUUIDPipe) token: string,
    @Body() dto: AddGroupCartItemDto,
    @CurrentUser('uid') userId: string,
  ) {
    return this.service.addItem(token, userId, dto)
  }

  /** DELETE /api/v1/group-cart/:token/items/:itemId — remove own item */
  @Delete(':token/items/:itemId')
  @HttpCode(HttpStatus.OK)
  removeItem(
    @Param('token', ParseUUIDPipe) token: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @CurrentUser('uid') userId: string,
  ) {
    return this.service.removeItem(token, userId, itemId)
  }

  /** POST /api/v1/group-cart/:token/checkout — creator checkout */
  @Post(':token/checkout')
  @HttpCode(HttpStatus.CREATED)
  checkout(
    @Param('token', ParseUUIDPipe) token: string,
    @Body() dto: GroupCartCheckoutDto,
    @CurrentUser('uid') userId: string,
  ) {
    return this.service.checkout(token, userId, dto)
  }
}
