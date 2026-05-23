# Accessibility Checklist for Future Stories

> Story 10.2 — TalkBack Arabic Screen Reader Support
> Use this checklist when reviewing any new screen or component PR.

## Interactive Element Rules

| Element type | Required props |
|---|---|
| `TouchableOpacity` / `Pressable` | `accessibilityRole="button"` + Arabic `accessibilityLabel` |
| `TextInput` | `accessibilityLabel` (Arabic field name) |
| Icon-only button (no visible text) | `accessibilityLabel` (Arabic purpose, e.g. `زر البحث`) |
| Toggle / switch | `accessibilityRole="switch"` + `accessibilityState={{ checked }}` + `accessibilityHint` |
| Tab / chip | `accessibilityRole="tab"` + `accessibilityLabel` |
| Progress bar | `accessibilityRole="progressbar"` + `accessibilityLabel` with current state |

## Dynamic Value Rules (AC3)

- Cart badge: include item count and merchant count.  
  Example: `السلة: 3 منتجات في السلة من محلين`
- Quantity buttons: include product name.  
  Example: `زيادة كمية عيش بلدي`
- Order status: include order ID and status.  
  Example: `أوردر رقم 1042 في الطريق`
- Route progress: include confirmed/total.  
  Example: `تقدم المسار: 2 من 3 محطات تم استلامها`

## List Item Order (AC4)

TalkBack must announce items in this order:

1. **Name** — what the item is
2. **Key detail** — price, status, or quantity
3. **Available action** — add, reorder, accept, etc.

Set `accessibilityLabel` on the card container to combine name + detail, and keep the action as a separate focusable `TouchableOpacity`.

## Announcement Rules (AC5)

Call `AccessibilityInfo.announceForAccessibility(arabicMessage)` whenever:
- A toast/error message appears
- A form validation fails
- A background operation fails silently
- A dynamic list updates significantly

Announcement must fire **within 1 second** of the state change.

## Language Rules

- **All labels must be in Arabic (ar-EG).**  No English accessibility labels.
- Use the shared helpers from `@hamama/ui` (`qtyIncreaseLabel`, `productItemLabel`, etc.) for consistency.
- Do not use translated strings at runtime — labels are hardcoded Arabic.

## Testing Requirements

Each story that adds interactive controls must include:
1. An assertion that `accessibilityLabel` is defined and contains Arabic (`/[\u0600-\u06FF]/`)
2. An assertion for `accessibilityRole` on all buttons/switches
3. A test for `AccessibilityInfo.announceForAccessibility` if errors/toasts are added

## Non-Interactive View Warning

**Never set `accessibilityRole="button"` on a plain `View` or non-pressable container.**  
Only `TouchableOpacity`, `Pressable`, or `TouchableHighlight` should have `accessibilityRole="button"`.  
Use `accessible={true}` with `accessibilityLabel` on container Views that summarise their children for TalkBack.
