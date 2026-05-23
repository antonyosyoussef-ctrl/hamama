/**
 * NotificationPayloadHandler — Story 5.3 AC1, AC2, AC3
 *
 * Routes incoming FCM/Expo notification data payloads for the Merchant app.
 *
 * Responsibilities:
 * 1. Configure the Android `merchant_order_alerts` high-priority channel (AC2)
 * 2. Register Expo notification categories with inline `قبول` action (AC3)
 * 3. Handle foreground notification events → trigger OrderAlertModal (AC4)
 * 4. Handle background/notification-tap responses → call REST accept endpoint (AC3)
 *
 * Android silent-mode bypass (AC2):
 * - Channel importance = MAX (IMPORTANCE_HIGH / IMPORTANCE_MAX on Android)
 * - This allows the OS to show heads-up notifications and play sound even
 *   when the device is in "Do Not Disturb" or vibrate mode, because
 *   IMPORTANCE_MAX maps to Android's PRIORITY_HIGH alarm-channel behavior.
 * - NOTE: Full alarm-channel bypass (bypasses DND entirely) requires
 *   USE_FULL_SCREEN_INTENT permission (Android 14+) and may require user
 *   explicitly granting the "Alarms & Reminders" permission in newer Android
 *   versions. This limitation is documented in the app.
 * - iOS: Silent mode always suppresses sound; the notification is still
 *   delivered silently with a badge — documented OS limitation.
 */
import * as Notifications from 'expo-notifications'
import * as Haptics from 'expo-haptics'
import { Platform } from 'react-native'
import type { MerchantNotificationAction, MerchantWeeklyTopSellerNotificationPayload } from '@hamama/shared-types'

/** Channel ID for urgent merchant order alerts */
export const MERCHANT_ORDER_CHANNEL_ID = 'merchant_order_alerts'

/** Notification category ID for new order actions */
export const MERCHANT_NEW_ORDER_CATEGORY = 'MERCHANT_NEW_ORDER'

/** FCM data payload type discriminator */
export const MERCHANT_NEW_ORDER_TYPE = 'merchant_new_order'

/** FCM data payload type discriminator for weekly top-seller notification (Story 8.3) */
export const MERCHANT_WEEKLY_TOP_SELLER_TYPE = 'merchant_weekly_top_seller'

/** Shape of FCM data payload for merchant:new_order */
interface MerchantNewOrderPayload {
  type: typeof MERCHANT_NEW_ORDER_TYPE
  orderId: string
  merchantId: string
  itemCount: string
  totalAmount: string
  expiresAt: string
}

/**
 * Set up the Android notification channel for urgent merchant order alerts.
 * Must be called before notifications can be displayed on Android.
 *
 * Safe to call multiple times — Expo deduplicates channel registration.
 */
export async function setupMerchantOrderChannel(): Promise<void> {
  if (Platform.OS !== 'android') return

  await Notifications.setNotificationChannelAsync(MERCHANT_ORDER_CHANNEL_ID, {
    name: 'تنبيهات الأوردرات الجديدة',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
    enableVibrate: true,
    // lockscreenVisibility: PUBLIC allows the notification on the lock screen
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    bypassDnd: false, // Full DND bypass requires USE_FULL_SCREEN_INTENT — see header note
    enableLights: true,
  })
}

/**
 * Register the notification category with an inline `قبول` action.
 * This enables the lock-screen / notification-shade accept button (AC3).
 */
export async function registerMerchantOrderCategory(): Promise<void> {
  await Notifications.setNotificationCategoryAsync(MERCHANT_NEW_ORDER_CATEGORY, [
    {
      identifier: 'ACCEPT_ORDER',
      buttonTitle: 'قبول',
      options: {
        opensAppToForeground: false, // Action runs without opening the app (when platform supports)
        isDestructive: false,
        isAuthenticationRequired: false,
      },
    },
  ])
}

/**
 * Parse a notification response action triggered from a background/lock-screen notification.
 * Returns a MerchantNotificationAction if it's an accept_order action, otherwise null.
 */
export function parseNotificationAction(
  response: Notifications.NotificationResponse,
): MerchantNotificationAction | null {
  const data = response.notification.request.content.data as Partial<MerchantNewOrderPayload>

  if (data?.type !== MERCHANT_NEW_ORDER_TYPE) return null
  if (!data.orderId || !data.merchantId) return null

  if (response.actionIdentifier === 'ACCEPT_ORDER') {
    return {
      type: 'accept_order',
      orderId: data.orderId,
      merchantId: data.merchantId,
    }
  }

  return null
}

/**
 * Parse a foreground notification to check if it's a merchant new-order event.
 * Returns the payload if matched, otherwise null.
 */
export function parseForegroundMerchantOrder(
  notification: Notifications.Notification,
): MerchantNewOrderPayload | null {
  const data = notification.request.content.data as Partial<MerchantNewOrderPayload>
  if (data?.type !== MERCHANT_NEW_ORDER_TYPE) return null
  if (!data.orderId || !data.merchantId) return null
  return data as MerchantNewOrderPayload
}

/**
 * Trigger haptic confirmation feedback on successful order acceptance.
 * Used by both foreground modal and background notification action handler.
 */
export async function hapticAcceptConfirmation(): Promise<void> {
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  } catch {
    // Haptics not available on all devices — degrade silently
  }
}

/**
 * Parse a notification tap response for the weekly top-seller notification.
 * Returns the deep-link target string if matched, otherwise null.
 *
 * Story 8.3 AC4: tapping the notification navigates to the earnings weekly tab.
 */
export function parseWeeklyTopSellerDeepLink(
  response: Notifications.NotificationResponse,
): string | null {
  const data = response.notification.request.content.data as Partial<MerchantWeeklyTopSellerNotificationPayload>
  if (data?.type !== MERCHANT_WEEKLY_TOP_SELLER_TYPE) return null
  return data.deepLink ?? '/(home)/earnings?tab=week'
}
