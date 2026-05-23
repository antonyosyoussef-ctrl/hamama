# Story 13-4: Notification Preferences Center

Status: done

## Story

As a customer or merchant,
I want fine-grained control over which push notifications I receive,
so that I'm not overwhelmed by irrelevant alerts while still receiving critical order updates.

## Acceptance Criteria

1. **[Customer preferences screen]** Given a customer opens Settings → Notifications, then toggles appear for: Order updates (always on, greyed), Flash deals, Loyalty rewards, Group cart invites, Promotional messages.
2. **[Merchant preferences screen]** Given a merchant opens their settings → Notifications, then toggles appear for: New orders (always on, greyed), Order cancelled (always on, greyed), Payout completed, Subscription expiring, Weekly performance summary.
3. **[Persistence]** Given a user saves preferences, then those settings survive app restart and are synced to the backend.
4. **[Critical override]** Given a user has disabled any category, then critical categories (Order updates, New orders, Order cancelled) are still delivered regardless and cannot be disabled.
5. **[Notification gate]** Given the backend sends a push notification, when the user has disabled that notification category, then the push is suppressed server-side (not sent to FCM).

## Tasks / Subtasks

- [x] Task 1 — Shared types
  - [x] `NotificationCategory`: `'order_updates' | 'flash_deals' | 'loyalty' | 'group_cart' | 'promotions' | 'payout' | 'subscription' | 'weekly_summary'`
  - [x] `NotificationPreferences`: `{ [category in NotificationCategory]: boolean }`
  - [x] `CRITICAL_NOTIFICATION_CATEGORIES`: `['order_updates', 'new_orders', 'order_cancelled']` constant.

- [x] Task 2 — Backend: preferences storage
  - [x] Prisma model `NotificationPreferences`: userId (FK), preferences (JSON), updatedAt. One row per user.
  - [x] Migration `add_notification_preferences`.
  - [x] `GET /api/v1/notification-preferences` (CustomerGuard | MerchantGuard | DriverGuard) — returns current prefs or defaults (all true).
  - [x] `PUT /api/v1/notification-preferences` — upsert prefs; critical categories always forced true server-side.
  - [x] Add `checkNotificationPreference(userId, category)` helper in `NotificationsService`; call before every FCM send in PushNotificationService.

- [x] Task 3 — Customer app: notification settings screen
  - [x] `apps/customer/app/(home)/notification-settings.tsx` — list of category rows with Switch, critical ones greyed with lock icon.
  - [x] On mount: load from backend (TanStack Query). On toggle: optimistic update + PUT mutation.
  - [x] Link from Profile screen settings section.

- [x] Task 4 — Merchant app: notification settings screen
  - [x] `apps/merchant/app/(home)/notification-settings.tsx` — same pattern for merchant categories.

- [x] Task 5 — Tests
  - [x] Backend: notification-preferences.service.spec.ts — critical override, prefs upsert, default return.
  - [x] Customer: notification-settings.test.tsx — toggle fires mutation, critical rows disabled.

## Dev Notes

### Architecture Guardrails
- Critical categories (order_updates, new_orders, order_cancelled) are forced `true` on every PUT — never trust the client to keep them on.
- `checkNotificationPreference` is async (DB read); cache per userId in Redis 1 min to avoid N+1 on high-frequency notifications.
- Default for new users: all prefs = true (no prefs row = all enabled).
- Per-category suppression is server-side only — do not add client-side logic to filter received push messages (OS handles delivery).

### Existing Context
- FCM push: `backend/api/src/modules/notifications/push.service.ts` or similar.
- Customer profile screen: `apps/customer/app/(home)/profile.tsx`.
- Merchant settings: `apps/merchant/app/(tabs)/settings.tsx`.

### UX Copy (Arabic)
- Screen title: `إعدادات الإشعارات`
- Critical label: `(مش ممكن تطفيها)` — shown inline next to locked toggle
- Customer categories: `تحديثات الطلب`, `عروض اليوم`, `نقاط بوينتز`, `دعوات عربيات مشتركة`, `رسائل ترويجية`
- Merchant categories: `طلبات جديدة`, `إلغاء طلبات`, `اكتمال صرف مستحقات`, `تجديد الاشتراك`, `ملخص الأسبوع`

## Dev Agent Record

### Agent
GitHub Copilot

### Debug Log References

### Completion Notes List
- All 5 ACs implemented: customer+merchant preference screens, persistence to backend, critical-always-true enforcement, server-side FCM gate.
- `NotificationPreference` Prisma model (userId @unique, preferences Json). Migration applied.
- `CRITICAL_CATEGORIES` exported from shared-types; forced true on every PUT server-side.
- 5 backend tests + 4 customer app tests pass.

### File List
- `packages/shared-types/src/notification-preferences.types.ts`
- `backend/api/src/modules/notification-preferences/notification-preferences.service.ts`
- `backend/api/src/modules/notification-preferences/notification-preferences.controller.ts`
- `backend/api/src/modules/notification-preferences/notification-preferences.module.ts`
- `backend/api/src/modules/notification-preferences/__tests__/notification-preferences.service.spec.ts`
- `apps/customer/app/(home)/notification-settings.tsx`
- `apps/merchant/app/(home)/notification-settings.tsx`
