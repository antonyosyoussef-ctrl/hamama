// Referral — Story 7.3: Referral Link Generation & Auto-Apply

/** Status of a referral attribution record */
export type ReferralAttributionStatus =
  | 'attributed'         // referral code associated with new user; discount not yet applied
  | 'discount_applied'   // first order placed with referral discount
  | 'reward_credited'    // referrer reward sent after delivery

/** Response from GET /api/v1/referrals/me/code */
export interface ReferralCodeResponse {
  code: string
  shareUrl: string  // e.g. "hamama-customer://ref/ABC12345" for native share sheet
}

/** Response from POST /api/v1/referrals/apply */
export interface ApplyReferralResponse {
  applied: boolean
  referrerId?: string
}

/** Single reward record for GET /api/v1/referrals/me/rewards */
export interface ReferralRewardItem {
  id: string
  amountEGP: number
  creditedAt: string
}

/** Response from GET /api/v1/referrals/me/rewards */
export interface ReferralRewardsResponse {
  totalEarned: number
  rewards: ReferralRewardItem[]
}
