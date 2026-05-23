import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common'
import { ScheduledOrdersService } from './scheduled-orders.service'
import { CreateScheduledOrderDto } from './dto/create-scheduled-order.dto'
import { UpdateScheduledOrderDto } from './dto/update-scheduled-order.dto'
import { CustomerGuard } from '../../common/guards/customer.guard'
import { CurrentUser } from '../../common/decorators/current-user.decorator'

@Controller('orders')
@UseGuards(CustomerGuard)
export class ScheduledOrdersController {
  constructor(private readonly service: ScheduledOrdersService) {}

  /** POST /api/v1/orders/schedule — create a scheduled order */
  @Post('schedule')
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() dto: CreateScheduledOrderDto,
    @CurrentUser('uid') userId: string,
  ) {
    return this.service.create(dto, userId)
  }

  /** GET /api/v1/orders/scheduled — list pending scheduled/recurring orders */
  @Get('scheduled')
  list(@CurrentUser('uid') userId: string) {
    return this.service.listForUser(userId)
  }

  /** PATCH /api/v1/orders/scheduled/:id — edit delivery time */
  @Patch('scheduled/:id')
  updateTime(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateScheduledOrderDto,
    @CurrentUser('uid') userId: string,
  ) {
    return this.service.updateTime(id, dto, userId)
  }

  /** DELETE /api/v1/orders/scheduled/:id — cancel */
  @Delete('scheduled/:id')
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('uid') userId: string,
  ) {
    return this.service.cancel(id, userId)
  }
}
