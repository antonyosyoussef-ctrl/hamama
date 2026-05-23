import {
  IsDateString,
  IsIn,
  IsOptional,
  IsUUID,
} from 'class-validator'
import type { AdminExportType } from '@hamama/shared-types'

export class ExportQueryDto {
  @IsDateString()
  dateFrom!: string

  @IsDateString()
  dateTo!: string

  @IsOptional()
  @IsUUID()
  neighborhoodId?: string

  /** Story 12.8: City-scoped export filter. When provided, scopes to that city's neighborhoods. */
  @IsOptional()
  @IsUUID()
  cityId?: string
}

export class ExportTypeParam {
  @IsIn(['orders', 'users', 'earnings'], {
    message: 'نوع التصدير يجب أن يكون أحد: orders, users, earnings',
  })
  type!: AdminExportType
}
