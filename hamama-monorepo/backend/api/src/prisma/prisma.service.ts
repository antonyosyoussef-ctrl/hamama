import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common'
import { PrismaClient } from '@prisma/client'
import { EncryptionService } from '../common/encryption.service'
import { registerPiiMiddleware } from '../common/pii-encryption.middleware'

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly encryption: EncryptionService) {
    super()
    // Register PII middleware BEFORE connect so it intercepts all operations
    registerPiiMiddleware(this, this.encryption)
  }

  async onModuleInit(): Promise<void> {
    await this.$connect()
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect()
  }
}
