/**
 * AdminExportController — Story 9.4: Platform Data CSV Export
 *
 * GET /api/v1/admin/export/:type?dateFrom=&dateTo=&neighborhoodId=
 *
 * Protected by AdminGuard (role='admin' Firebase claim).
 * Delegates to AdminExportService for CSV generation or async job dispatch.
 */
import {
  Controller,
  Get,
  Param,
  Query,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common'
import { AdminGuard } from '../../common/guards/admin.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import { AdminExportService } from './admin-export.service'
import { ExportQueryDto, ExportTypeParam } from './dto/export-query.dto'
import type { AdminExportResponse } from '@hamama/shared-types'

@Controller('admin/export')
@UseGuards(AdminGuard)
export class AdminExportController {
  constructor(private readonly service: AdminExportService) {}

  /**
   * GET /api/v1/admin/export/:type
   * AC1 — accepts type (orders|users|earnings), dateFrom, dateTo, neighborhoodId.
   * AC2 — supports all three export types.
   * AC3 — CSV returned with UTF-8 BOM for Arabic Excel compatibility.
   * AC4 — >90-day ranges return async job info.
   * AC5 — only admins can reach this endpoint; audit log written in service.
   */
  @Get(':type')
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  async export(
    @Param() params: ExportTypeParam,
    @Query() query: ExportQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<AdminExportResponse> {
    return this.service.exportData(params.type, query, req.user.uid)
  }
}
