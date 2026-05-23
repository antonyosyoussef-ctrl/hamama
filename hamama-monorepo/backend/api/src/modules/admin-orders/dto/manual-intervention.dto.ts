import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator'
import type { OrderStatus } from '@hamama/shared-types'

export class ManualInterventionDto {
  @IsIn(['accepted', 'picked_up', 'delivered'], {
    message: 'newStatus must be one of: accepted, picked_up, delivered',
  })
  newStatus!: Extract<OrderStatus, 'accepted' | 'picked_up' | 'delivered'>

  @IsString()
  @IsNotEmpty({ message: 'الملاحظة مطلوبة للتدخل اليدوي' })
  @MaxLength(1000)
  note!: string
}
