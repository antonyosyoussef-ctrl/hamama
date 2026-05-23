import { Module } from '@nestjs/common'
import { PrismaModule } from '../../prisma/prisma.module'
import { DarkStoresController } from './dark-stores.controller'
import { DarkStoresService } from './dark-stores.service'
import { DarkStoresRepository } from './dark-stores.repository'
import { FirebaseModule } from '../../firebase/firebase.module'

@Module({
  imports: [PrismaModule, FirebaseModule],
  controllers: [DarkStoresController],
  providers: [DarkStoresService, DarkStoresRepository],
  exports: [DarkStoresService],
})
export class DarkStoresModule {}
