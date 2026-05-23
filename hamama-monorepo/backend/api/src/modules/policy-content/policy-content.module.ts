import { Module } from '@nestjs/common'
import { PublicPolicyController, AdminPolicyController } from './policy-content.controller'
import { PolicyContentService } from './policy-content.service'
import { PrismaModule } from '../../prisma/prisma.module'

@Module({
  imports: [PrismaModule],
  controllers: [PublicPolicyController, AdminPolicyController],
  providers: [PolicyContentService],
  exports: [PolicyContentService],
})
export class PolicyContentModule {}
