import { IsUUID } from 'class-validator'

/** Story 6.2: Body for POST /api/v1/orders/:orderId/pickup */
export class ConfirmPickupDto {
  @IsUUID()
  merchantId!: string
}
