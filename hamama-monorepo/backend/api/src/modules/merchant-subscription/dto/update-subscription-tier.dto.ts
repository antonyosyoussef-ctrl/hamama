import { IsIn } from 'class-validator'
import type { MerchantSubscriptionTier } from '@hamama/shared-types'

const VALID_TIERS: MerchantSubscriptionTier[] = ['trial', 'basic', 'premium']

export class UpdateSubscriptionTierDto {
  @IsIn(VALID_TIERS, { message: 'tier must be trial, basic, or premium' })
  tier!: MerchantSubscriptionTier
}
