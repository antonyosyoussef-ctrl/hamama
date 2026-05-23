import { Controller, Get, Put, Body, Req, UseGuards } from '@nestjs/common'
import { NotificationPreferencesService } from './notification-preferences.service'
import { CustomerGuard } from '../../common/guards/customer.guard'
import type { AuthenticatedRequest } from '../../common/guards/firebase-auth.guard'
import type { NotificationPreferences } from '@hamama/shared-types'

class UpdatePreferencesDto {
  preferences!: Partial<NotificationPreferences>
}

@Controller('notification-preferences')
@UseGuards(CustomerGuard)
export class NotificationPreferencesController {
  constructor(private readonly service: NotificationPreferencesService) {}

  @Get()
  async getPreferences(@Req() req: AuthenticatedRequest) {
    const preferences = await this.service.getPreferences(req.user.uid)
    return { data: { preferences } }
  }

  @Put()
  async updatePreferences(
    @Body() dto: UpdatePreferencesDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const preferences = await this.service.updatePreferences(req.user.uid, dto.preferences)
    return { data: { preferences } }
  }
}
