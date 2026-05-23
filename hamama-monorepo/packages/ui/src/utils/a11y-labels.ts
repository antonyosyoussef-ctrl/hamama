/**
 * a11y-labels.ts — Story 10.2: TalkBack Arabic Screen Reader Support
 *
 * Shared helpers for constructing Arabic accessibility labels across customer,
 * merchant, and driver apps.  All labels are in Egyptian Arabic (ar-EG).
 *
 * Usage:
 *   import { cartLabel, productItemLabel } from '@hamama/ui'
 */

// ── Cart ──────────────────────────────────────────────────────────────────────

/**
 * Dynamic cart FAB label.
 * e.g. "السلة: 3 منتجات في السلة من محلين"
 */
export function cartLabel(totalItems: number, merchantCount: number): string {
  const itemsText =
    totalItems === 1 ? 'منتج واحد في السلة' : `${totalItems} منتجات في السلة`
  const merchantText =
    merchantCount === 1 ? 'محل واحد' : `${merchantCount} محلات`
  return `السلة: ${itemsText} من ${merchantText}`
}

/**
 * Quantity increase button label.
 * e.g. "زيادة كمية عيش بلدي"
 */
export function qtyIncreaseLabel(productName: string): string {
  return `زيادة كمية ${productName}`
}

/**
 * Quantity decrease button label.
 * e.g. "تقليل كمية عيش بلدي"
 */
export function qtyDecreaseLabel(productName: string): string {
  return `تقليل كمية ${productName}`
}

/**
 * Remove item from cart label.
 * e.g. "حذف عيش بلدي من السلة"
 */
export function cartRemoveLabel(productName: string): string {
  return `حذف ${productName} من السلة`
}

// ── Product ───────────────────────────────────────────────────────────────────

/**
 * Product card summary label (AC4: name → price → merchant).
 * e.g. "عيش بلدي، 5 جنيه، من محل النور"
 */
export function productItemLabel(
  name: string,
  price: number,
  merchantName: string,
): string {
  return `${name}، ${price.toFixed(2)} جنيه، من ${merchantName}`
}

/**
 * Add-to-cart button label.
 * e.g. "إضافة عيش بلدي للسلة"
 */
export function addToCartLabel(productName: string): string {
  return `إضافة ${productName} للسلة`
}

// ── Orders ────────────────────────────────────────────────────────────────────

/**
 * Order status label for TalkBack announcement.
 * e.g. "أوردر رقم 1042 في الطريق"
 */
export function orderStatusLabel(orderId: string, statusText: string): string {
  return `أوردر رقم ${orderId} ${statusText}`
}

/**
 * Reorder button label with order details.
 * e.g. "اطلب تاني — 3 منتجات بقيمة 45 جنيه"
 */
export function reorderLabel(itemCount: number, totalAmount: number): string {
  const itemsText = itemCount === 1 ? 'منتج' : 'منتجات'
  return `اطلب تاني — ${itemCount} ${itemsText} بقيمة ${totalAmount.toFixed(2)} جنيه`
}

// ── Inventory ─────────────────────────────────────────────────────────────────

/**
 * Inventory toggle accessibility hint.
 */
export function inventoryToggleHint(isCurrentlyAvailable: boolean): string {
  return isCurrentlyAvailable
    ? 'اضغط لإخفاء المنتج عن الزبائن'
    : 'اضغط لإظهار المنتج للزبائن'
}

// ── Driver ────────────────────────────────────────────────────────────────────

/**
 * Route progress label.
 * e.g. "تقدم المسار: 2 من 3 محطات تم استلامها"
 */
export function routeProgressLabel(confirmed: number, total: number): string {
  return `تقدم المسار: ${confirmed} من ${total} محطات تم استلامها`
}

/**
 * Pickup confirmation button label.
 * e.g. "استلمت من محل النور"
 */
export function pickupConfirmLabel(merchantName: string): string {
  return `استلمت من ${merchantName}`
}

// ── Announcements ─────────────────────────────────────────────────────────────

/**
 * Build announcement text for unavailable cart items.
 * e.g. "2 منتج في السلة مش متاح دلوقتي"
 */
export function unavailableItemsAnnouncement(count: number): string {
  return count === 1
    ? 'منتج واحد في السلة مش متاح دلوقتي'
    : `${count} منتجات في السلة مش متاحة دلوقتي`
}
