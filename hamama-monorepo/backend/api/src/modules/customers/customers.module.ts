import { Module } from '@nestjs/common'
import { CustomersService } from './customers.service'
import { CustomersController } from './customers.controller'
import { PrismaModule } from '../../prisma/prisma.module'

/**
 * CustomersModule — Story 3.1: Customer address management
 *
 * Provides:
 *   POST /api/v1/customers/me/addresses  — save/update delivery address
 */
@Module({
  imports: [PrismaModule],
  providers: [CustomersService],
  controllers: [CustomersController],
  exports: [CustomersService],
})
export class CustomersModule {}
