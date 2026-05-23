/**
 * Driver Gamification Types — Story 14-2: Driver Earnings Challenges & Bonuses
 *
 * Shared across backend (DriverGamificationService) and driver app (ChallengesScreen).
 */

/** Period a challenge covers */
export type DriverChallengePeriod = 'daily' | 'weekly'

/** What metric the challenge tracks */
export type DriverChallengeType = 'delivery_count' | 'rating_streak' | 'on_time_streak'

/** A challenge template (admin-defined) */
export interface DriverChallengeDefinition {
  id: string
  titleAr: string
  descriptionAr: string
  period: DriverChallengePeriod
  type: DriverChallengeType
  targetValue: number
  bonusEgp: number
  cityId?: string | null
  isActive: boolean
}

/** A driver's progress against one challenge for the current period */
export interface DriverChallengeProgress {
  challengeId: string
  titleAr: string
  descriptionAr: string
  period: DriverChallengePeriod
  type: DriverChallengeType
  currentValue: number
  targetValue: number
  bonusEgp: number
  completed: boolean
  bonusCredited: boolean
  periodStart: string // ISO date string
  periodEnd: string   // ISO date string
}

/** Full challenges summary returned to the driver app */
export interface DriverChallengesSummary {
  daily: DriverChallengeProgress[]
  weekly: DriverChallengeProgress[]
  /** Sum of bonuses earned but not yet paid out in a cashout */
  pendingBonusEgp: number
}

/** Admin: single challenge definition with participation stats */
export interface AdminDriverChallengeRow extends DriverChallengeDefinition {
  activeProgressCount: number
  completedCount: number
}
