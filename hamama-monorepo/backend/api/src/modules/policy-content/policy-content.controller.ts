/**
 * PolicyContentController — Story 15-7: Failed Delivery Policy endpoints
 *
 * Public (no auth):
 *   GET  /api/v1/policy/:key  — latest published policy for key
 *
 * Admin (AdminGuard):
 *   GET    /api/v1/admin/policy          — list all policies (all versions + drafts)
 *   POST   /api/v1/admin/policy          — create new draft
 *   PATCH  /api/v1/admin/policy/:id      — update draft
 *   POST   /api/v1/admin/policy/:id/publish — publish draft
 */
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common'
import { AdminGuard } from '../../common/guards/admin.guard'
import { PolicyContentService, CreatePolicyDto, UpdatePolicyDto } from './policy-content.service'

// ─── Public route ────────────────────────────────────────────────────────────

@Controller('policy')
export class PublicPolicyController {
  constructor(private readonly service: PolicyContentService) {}

  @Get(':key')
  async getPublishedPolicy(@Param('key') key: string) {
    const policy = await this.service.getPublishedPolicy(key)
    return {
      data: {
        id: policy.id,
        key: policy.key,
        title: policy.title,
        bodyAr: policy.bodyAr,
        summaryAr: policy.summaryAr,
        version: policy.version,
        publishedAt: policy.publishedAt,
      },
    }
  }
}

// ─── Admin routes ────────────────────────────────────────────────────────────

@UseGuards(AdminGuard)
@Controller('admin/policy')
export class AdminPolicyController {
  constructor(private readonly service: PolicyContentService) {}

  @Get()
  async listPolicies() {
    const policies = await this.service.listAllPolicies()
    return { data: policies }
  }

  @Post()
  async createPolicy(@Body() dto: CreatePolicyDto) {
    const policy = await this.service.createPolicy(dto)
    return { data: policy }
  }

  @Patch(':id')
  async updatePolicy(@Param('id') id: string, @Body() dto: UpdatePolicyDto) {
    const policy = await this.service.updatePolicy(id, dto)
    return { data: policy }
  }

  @Post(':id/publish')
  async publishPolicy(@Param('id') id: string) {
    const policy = await this.service.publishPolicy(id)
    return { data: policy }
  }
}
