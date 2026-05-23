/**
 * NotificationPreferencesService — Story 13-4: Notification Preferences Center
 *
 * GET /api/v1/notification-preferences  — returns current preferences for user
 * PUT /api/v1/notification-preferences  — update preferences (critical categories forced true)
 */
import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import type {
  NotificationCategory,
  NotificationPreferences,
} from '@hamama/shared-types'
import { CRITICAL_CATEGORIES } from '@hamama/shared-types'

const DEFAULT_PREFERENCES: NotificationPreferences = {
  order_status: true,
  order_ready: true,
  promotions: true,
  loyalty_points: true,
  merchant_news: true,
  survey: false,
  merchant_orders: true,
  merchant_payout: true,
  driver_pickup: true,
}

@Injectable()
export class NotificationPreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  async getPreferences(userId: string): Promise<NotificationPreferences> {
    const row = await this.prisma.notificationPreference.findUnique({
      where: { userId },
    })
    if (!row) return { ...DEFAULT_PREFERENCES }
    return this.mergeWithDefaults(row.preferences as Partial<NotificationPreferences>)
  }

  async updatePreferences(
    userId: string,
    updates: Partial<NotificationPreferences>,
  ): Promise<NotificationPreferences> {
    const current = await this.getPreferences(userId)

    // Merge updates, then force critical categories to true
    const merged: NotificationPreferences = { ...current, ...updates }
    for (const cat of CRITICAL_CATEGORIES as NotificationCategory[]) {
      merged[cat] = true
    }

    await this.prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId, preferences: merged },
      update: { preferences: merged },
    })

    return merged
  }

  private mergeWithDefaults(stored: Partial<NotificationPreferences>): NotificationPreferences {
    const result: NotificationPreferences = { ...DEFAULT_PREFERENCES }
    for (const key of Object.keys(stored) as NotificationCategory[]) {
      if (key in DEFAULT_PREFERENCES) {
        result[key] = stored[key] ?? DEFAULT_PREFERENCES[key]
      }
    }
    // Always enforce critical categories
    for (const cat of CRITICAL_CATEGORIES as NotificationCategory[]) {
      result[cat] = true
    }
    return result
  }
}
