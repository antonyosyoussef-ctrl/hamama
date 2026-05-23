/**
 * Tests for notification-payload-handler — Story 5.3 + Story 8.3
 *
 * Covers:
 * - parseNotificationAction returns MerchantNotificationAction for ACCEPT_ORDER
 * - parseNotificationAction returns null for unknown action
 * - parseNotificationAction returns null for non-merchant notification
 * - parseForegroundMerchantOrder returns payload for merchant_new_order type
 * - parseForegroundMerchantOrder returns null for other types
 * - parseForegroundMerchantOrder returns null for missing required fields
 * - parseWeeklyTopSellerDeepLink returns deep link for merchant_weekly_top_seller type (Story 8.3)
 * - parseWeeklyTopSellerDeepLink returns null for unrelated notification types (Story 8.3)
 */
import {
  parseNotificationAction,
  parseForegroundMerchantOrder,
  parseWeeklyTopSellerDeepLink,
  MERCHANT_NEW_ORDER_TYPE,
  MERCHANT_WEEKLY_TOP_SELLER_TYPE,
} from '../lib/notification-payload-handler'
import type { NotificationResponse, Notification } from 'expo-notifications'

function makeNotification(data: Record<string, unknown>): Notification {
  return {
    request: {
      content: { data, title: null, body: null, sound: null, badge: null },
      identifier: 'test-id',
      trigger: { type: 'push' },
    },
    date: Date.now(),
  } as unknown as Notification
}

function makeResponse(data: Record<string, unknown>, actionIdentifier: string): NotificationResponse {
  return {
    notification: makeNotification(data),
    actionIdentifier,
    userText: undefined,
  } as unknown as NotificationResponse
}

const validPayload = {
  type: MERCHANT_NEW_ORDER_TYPE,
  orderId: 'ord-abc',
  merchantId: 'mer-xyz',
  itemCount: '3',
  totalAmount: '149.50',
  expiresAt: '2026-04-25T12:00:00.000Z',
}

describe('parseNotificationAction', () => {
  it('returns accept_order action for ACCEPT_ORDER identifier', () => {
    const response = makeResponse(validPayload, 'ACCEPT_ORDER')
    const result = parseNotificationAction(response)
    expect(result).toEqual({
      type: 'accept_order',
      orderId: 'ord-abc',
      merchantId: 'mer-xyz',
    })
  })

  it('returns null for non-ACCEPT_ORDER identifier', () => {
    const response = makeResponse(validPayload, 'com.apple.UNNotificationDefaultActionIdentifier')
    const result = parseNotificationAction(response)
    expect(result).toBeNull()
  })

  it('returns null when type is not merchant_new_order', () => {
    const response = makeResponse({ type: 'other_event', orderId: 'x', merchantId: 'y' }, 'ACCEPT_ORDER')
    const result = parseNotificationAction(response)
    expect(result).toBeNull()
  })

  it('returns null when orderId is missing', () => {
    const { orderId: _omit, ...noOrderId } = validPayload
    const response = makeResponse(noOrderId, 'ACCEPT_ORDER')
    const result = parseNotificationAction(response)
    expect(result).toBeNull()
  })
})

describe('parseForegroundMerchantOrder', () => {
  it('returns payload for valid merchant_new_order notification', () => {
    const notification = makeNotification(validPayload)
    const result = parseForegroundMerchantOrder(notification)
    expect(result).toEqual(validPayload)
  })

  it('returns null for unrelated notification type', () => {
    const notification = makeNotification({ type: 'order_status_update', orderId: 'x' })
    const result = parseForegroundMerchantOrder(notification)
    expect(result).toBeNull()
  })

  it('returns null when orderId is missing', () => {
    const { orderId: _omit, ...noOrderId } = validPayload
    const notification = makeNotification(noOrderId)
    const result = parseForegroundMerchantOrder(notification)
    expect(result).toBeNull()
  })

  it('returns null when type is missing', () => {
    const notification = makeNotification({})
    const result = parseForegroundMerchantOrder(notification)
    expect(result).toBeNull()
  })
})

// ─── Story 8.3: parseWeeklyTopSellerDeepLink ──────────────────────────────

const weeklyTopSellerPayload = {
  type: MERCHANT_WEEKLY_TOP_SELLER_TYPE,
  productName: 'كشري بلدي',
  orderCount: '12',
  deepLink: '/(home)/earnings?tab=week',
}

describe('parseWeeklyTopSellerDeepLink', () => {
  it('returns the deep link for a merchant_weekly_top_seller notification (AC4)', () => {
    const response = makeResponse(weeklyTopSellerPayload, 'com.apple.UNNotificationDefaultActionIdentifier')
    const result = parseWeeklyTopSellerDeepLink(response)
    expect(result).toBe('/(home)/earnings?tab=week')
  })

  it('falls back to default deep link if deepLink field is missing', () => {
    const { deepLink: _omit, ...noDeepLink } = weeklyTopSellerPayload
    const response = makeResponse(noDeepLink, 'com.apple.UNNotificationDefaultActionIdentifier')
    const result = parseWeeklyTopSellerDeepLink(response)
    expect(result).toBe('/(home)/earnings?tab=week')
  })

  it('returns null for a merchant_new_order notification (AC4)', () => {
    const response = makeResponse(
      { type: MERCHANT_NEW_ORDER_TYPE, orderId: 'x', merchantId: 'y', itemCount: '1', totalAmount: '50', expiresAt: '' },
      'com.apple.UNNotificationDefaultActionIdentifier',
    )
    const result = parseWeeklyTopSellerDeepLink(response)
    expect(result).toBeNull()
  })

  it('returns null for an unrelated notification type', () => {
    const response = makeResponse({ type: 'driver_assigned' }, 'DEFAULT')
    const result = parseWeeklyTopSellerDeepLink(response)
    expect(result).toBeNull()
  })

  it('returns null when notification data is empty', () => {
    const response = makeResponse({}, 'DEFAULT')
    const result = parseWeeklyTopSellerDeepLink(response)
    expect(result).toBeNull()
  })
})
