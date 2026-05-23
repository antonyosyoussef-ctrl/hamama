import { Controller, Get, UseGuards } from '@nestjs/common'
import { CustomerGuard } from './common/guards/customer.guard'
import { CurrentUser, type CurrentUserPayload } from './common/decorators/current-user.decorator'

/**
 * Demo controller showing guards applied at controller level.
 * Only exists as a reference pattern — production routes live in their own modules.
 */
@Controller('demo')
@UseGuards(CustomerGuard)
export class DemoGuardController {
  @Get('profile')
  getProfile(@CurrentUser() user: CurrentUserPayload): CurrentUserPayload {
    return user
  }
}
