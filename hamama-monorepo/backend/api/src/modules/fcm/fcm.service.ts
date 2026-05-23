import { Injectable, Logger } from '@nestjs/common'
import * as admin from 'firebase-admin'

/**
 * FcmService — Story 2.4: Merchant Activation via Admin Approval
 *
 * Sends Firebase Cloud Messaging (FCM) push notifications to users.
 * If the target user has no registered FCM token, the send is skipped
 * gracefully (logged as info — no exception thrown).
 *
 * The merchant app registers its FCM token via PATCH /api/v1/auth/fcm-token
 * (implemented in this story's auth extension). If the token is missing (e.g.
 * merchant is on a very old device or registration never completed), we degrade
 * gracefully — the admin action still succeeds.
 */
@Injectable()
export class FcmService {
  private readonly logger = new Logger(FcmService.name)

  /**
   * Send a push notification to a specific user by their FCM token.
   *
   * @param fcmToken - The user's registered FCM device token (nullable)
   * @param title    - Notification title (shown in system tray)
   * @param body     - Notification body message
   * @param data     - Optional key-value data payload for deep-link navigation (Story 4.5 AC6)
   * @returns true if sent successfully, false if skipped (no token) or failed
   */
  async sendToToken(
    fcmToken: string | null | undefined,
    title: string,
    body: string,
    data?: Record<string, string>,
  ): Promise<boolean> {
    if (!fcmToken) {
      this.logger.log('FCM send skipped — no token registered for user')
      return false
    }

    try {
      const response = await admin.messaging().send({
        token: fcmToken,
        notification: { title, body },
        ...(data ? { data } : {}),
        android: {
          priority: 'high',
          notification: {
            channelId: 'hamama_notifications',
            sound: 'default',
          },
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
              badge: 1,
            },
          },
        },
      })

      this.logger.log(`FCM notification sent — messageId: ${response}`)
      return true
    } catch (err) {
      // Log failure but do NOT throw — FCM failure must not block admin actions
      this.logger.warn(`FCM send failed: ${String(err)}`)
      return false
    }
  }

  /**
   * Send a push notification to all subscribers of an FCM topic.
   * Used for neighborhood-wide notifications (e.g. flash deals — Story 11.5).
   *
   * @param topic - FCM topic name (e.g. 'neighborhood_abc123_customers')
   * @param title - Notification title
   * @param body  - Notification body
   * @param data  - Optional key-value data payload
   * @returns true if sent, false if failed
   */
  async sendToTopic(
    topic: string,
    title: string,
    body: string,
    data?: Record<string, string>,
  ): Promise<boolean> {
    try {
      const response = await admin.messaging().send({
        topic,
        notification: { title, body },
        ...(data ? { data } : {}),
        android: {
          priority: 'high',
          notification: {
            channelId: 'hamama_notifications',
            sound: 'default',
          },
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
            },
          },
        },
      })
      this.logger.log(`FCM topic notification sent to '${topic}' — messageId: ${response}`)
      return true
    } catch (err) {
      this.logger.warn(`FCM topic send failed for '${topic}': ${String(err)}`)
      return false
    }
  }
}
