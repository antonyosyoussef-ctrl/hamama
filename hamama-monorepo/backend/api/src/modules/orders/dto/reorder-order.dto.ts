import { IsUUID } from 'class-validator'

export class ReorderOrderParam {
  @IsUUID()
  orderId!: string
}
