/**
 * DarkStoresController — Story 12.7: Dark Store Pilot Fulfillment
 *
 * Admin endpoints (AdminGuard):
 *   POST   /api/v1/admin/dark-stores
 *   PATCH  /api/v1/admin/dark-stores/:id
 *   POST   /api/v1/admin/dark-stores/:id/inventory
 *   GET    /api/v1/admin/dark-stores
 *   GET    /api/v1/admin/dark-stores/:id
 *
 * All responses wrapped in { data: T } via global TransformInterceptor.
 */
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  ParseUUIDPipe,
  Req,
} from '@nestjs/common'
import { DarkStoresService } from './dark-stores.service'
import { AdminGuard } from '../../common/guards/admin.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import type {
  CreateDarkStoreRequest,
  UpdateDarkStoreRequest,
  BulkUpsertInventoryRequest,
} from '@hamama/shared-types'

@Controller('admin/dark-stores')
export class DarkStoresController {
  constructor(private readonly service: DarkStoresService) {}

  @Post()
  @UseGuards(AdminGuard)
  async create(@Body() dto: CreateDarkStoreRequest, @Req() req: AuthenticatedRequest) {
    return this.service.createDarkStore(req.user.uid, dto)
  }

  @Patch(':id')
  @UseGuards(AdminGuard)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDarkStoreRequest,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.updateDarkStore(req.user.uid, id, dto)
  }

  @Post(':id/inventory')
  @UseGuards(AdminGuard)
  async upsertInventory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BulkUpsertInventoryRequest,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.upsertInventory(req.user.uid, id, dto)
  }

  @Get()
  @UseGuards(AdminGuard)
  async list() {
    return this.service.listDarkStores()
  }

  @Get(':id')
  @UseGuards(AdminGuard)
  async getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getDarkStore(id)
  }
}
