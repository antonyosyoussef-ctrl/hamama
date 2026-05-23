/**
 * @hamama/api-client
 * Typed API client for Hamama backend.
 * Story 2.1: OTP registration and authentication endpoints.
 * Story 2.2: OTP login endpoints for returning users.
 * Story 2.6: Privacy consent and data deletion endpoints.
 * Story 3.1: GPS neighborhood detection and address management.
 */
import type {
  AckFirstOrderDelightResponse,
  AssignDriverResponse,
  CallDriverResponse,
  CancelOrderResponse,
  CartValidationRequest,
  CartValidationResponse,
  ConfirmCashDeliveryRequest,
  ConfirmCashDeliveryResponse,
  CreateOrderRequest,
  CreateOrderResponse,
  DeliveryConfirmationResponse,
  FirstOrderEligibilityResponse,
  InitiatePaymentResponse,
  LastOrderDetail,
  MerchantSubscriptionResponse,
  OrderDetailResponse,
  OrderTrackingResponse,
  PaymentStatusResponse,
  PickupConfirmationResponse,
  ProductSummary,
  ReorderResponse,
  SubscriptionUpgradeInitResponse,
  GroupCartResponse,
  CreateGroupCartResponse,
  JoinGroupCartResponse,
  AddGroupCartItemRequest,
  GroupCartItemMutationResponse,
  GroupCartCheckoutResponse,
  RecommendationsResponse,
  RecipesResponse,
  RecipeMappingResult,
  VoiceParseResponse,
  MyCorporateAccountsResponse,
  CorporateCheckoutValidation,
  CorporateOrderResponse,
  CorporateAccountResponse,
  AdminCorporateAccountsResponse,
  InviteMemberResponse,
} from '@hamama/shared-types'

const BASE_URL = process.env['EXPO_PUBLIC_API_URL'] ?? 'http://localhost:3000/api/v1'

interface ApiResponse<T> {
  data: T
}

interface ApiError {
  statusCode: number
  message: string
  code: string
  timestamp: string
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  const json = (await response.json()) as ApiResponse<T> | ApiError

  if (!response.ok) {
    const err = json as ApiError
    throw new Error(err.message ?? 'Unexpected error')
  }

  return (json as ApiResponse<T>).data
}

async function postAuthenticated<T>(path: string, idToken: string): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
  })

  const json = (await response.json()) as ApiResponse<T> | ApiError

  if (!response.ok) {
    const err = json as ApiError
    throw new Error(err.message ?? 'Unexpected error')
  }

  return (json as ApiResponse<T>).data
}

// ─── Auth Endpoints — Story 2.1 ───────────────────────────────────────────────

export interface SendOtpResponse {
  sent: boolean
}

export interface VerifyOtpResponse {
  customToken: string
  userId: string
  isNewUser: boolean
}

export type UserRole = 'customer' | 'merchant' | 'driver'

/**
 * Send a 6-digit OTP to an Egyptian phone number.
 * @param phone - 11-digit Egyptian mobile (e.g., "01012345678")
 * @param role - The app role: customer | merchant | driver
 */
export async function sendOtp(phone: string, role: UserRole): Promise<SendOtpResponse> {
  return post<SendOtpResponse>('/auth/otp/send', { phone, role })
}

/**
 * Verify OTP and register/login the user.
 * Returns a Firebase custom token for signInWithCustomToken.
 * @param phone - Egyptian mobile number
 * @param otp - 6-digit OTP entered by user
 * @param role - User role
 * @param neighborhoodId - UUID from GPS detection (optional)
 * @param referralCode - Optional referral code from deep link (Story 7.3)
 */
export async function verifyOtp(
  phone: string,
  otp: string,
  role: UserRole,
  neighborhoodId: string,
  referralCode?: string,
): Promise<VerifyOtpResponse> {
  return post<VerifyOtpResponse>('/auth/otp/verify-and-register', {
    phone,
    otp,
    role,
    neighborhoodId,
    ...(referralCode ? { referralCode } : {}),
  })
}

// ─── Auth Endpoints — Story 2.2 ───────────────────────────────────────────────

export interface SendLoginOtpResponse {
  sent: boolean
}

export interface VerifyLoginResponse {
  customToken: string
  userId: string
  role: string
  neighborhoodId: string
}

/**
 * Send a 6-digit OTP to a registered Egyptian phone number (login flow).
 * Returns 404 if phone is not registered — caller should show "الرقم ده مش مسجل".
 * @param phone - 11-digit Egyptian mobile (e.g., "01012345678")
 */
export async function sendLoginOtp(phone: string): Promise<SendLoginOtpResponse> {
  return post<SendLoginOtpResponse>('/auth/otp/send-login', { phone })
}

/**
 * Verify OTP for a returning user login.
 * Returns Firebase custom token + role + neighborhoodId restored from DB.
 * @param phone - Egyptian mobile number
 * @param otp - 6-digit OTP entered by user
 */
export async function verifyLogin(phone: string, otp: string): Promise<VerifyLoginResponse> {
  return post<VerifyLoginResponse>('/auth/otp/verify-login', { phone, otp })
}

// ─── Privacy Endpoints — Story 2.6 ───────────────────────────────────────────

export interface ConsentResponse {
  recorded: boolean
}

export interface DeleteAccountResponse {
  requested: boolean
}

/**
 * Record explicit privacy consent (PDPL Law 151/2020).
 * Must be called after the user taps "أوافق وأكمل التسجيل" on the consent screen.
 * @param idToken - Firebase ID token from getIdToken()
 */
export async function recordConsent(idToken: string): Promise<ConsentResponse> {
  return postAuthenticated<ConsentResponse>('/auth/consent', idToken)
}

/**
 * Initiate PDPL-compliant account deletion.
 * Immediately revokes Firebase tokens. PII is anonymised within 72 hours via BullMQ job.
 * After calling this, sign the user out locally.
 * @param idToken - Firebase ID token from getIdToken()
 */
export async function requestAccountDeletion(idToken: string): Promise<DeleteAccountResponse> {
  return postAuthenticated<DeleteAccountResponse>('/auth/delete-account', idToken)
}

// ─── Neighborhood Endpoints — Story 3.1 ──────────────────────────────────────

export interface NearestNeighborhoodResponse {
  id: string
  displayNameAr: string
  activeShopCount: number
}

export interface SaveAddressPayload {
  lat: number
  lng: number
  neighborhoodId: string
  label?: string
  isDefault: boolean
}

export interface SaveAddressResponse {
  saved: boolean
}

async function getAuthenticated<T>(path: string, idToken: string): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${idToken}` },
  })

  const json = (await response.json()) as ApiResponse<T> | ApiError

  if (!response.ok) {
    const err = json as ApiError
    throw new Error(err.message ?? 'Unexpected error')
  }

  return (json as ApiResponse<T>).data
}

async function postAuthenticatedWithBody<T>(path: string, idToken: string, body: unknown): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body),
  })

  const json = (await response.json()) as ApiResponse<T> | ApiError

  if (!response.ok) {
    const err = json as ApiError
    throw new Error(err.message ?? 'Unexpected error')
  }

  return (json as ApiResponse<T>).data
}

async function patchAuthenticated<T>(path: string, idToken: string, body: unknown): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body),
  })

  const json = (await response.json()) as ApiResponse<T> | ApiError

  if (!response.ok) {
    const err = json as ApiError
    throw new Error(err.message ?? 'Unexpected error')
  }

  return (json as ApiResponse<T>).data
}

/**
 * Find the nearest neighborhood to a GPS coordinate.
 * Throws when no neighborhood covers the point (e.g., unsupported area).
 *
 * AC1/AC2: Called after GPS permission granted during OTP step.
 * AC4: Called on pin drag inside GPSLocationPicker (debounced 500ms).
 *
 * @param idToken - Firebase ID token
 * @param lat - Latitude from expo-location
 * @param lng - Longitude from expo-location
 */
export async function getNearestNeighborhood(
  idToken: string,
  lat: number,
  lng: number,
): Promise<NearestNeighborhoodResponse> {
  return getAuthenticated<NearestNeighborhoodResponse>(
    `/neighborhoods/nearest?lat=${lat}&lng=${lng}`,
    idToken,
  )
}

/**
 * Get all active neighborhoods as a searchable list.
 * AC3: Used in neighborhood-select screen when GPS is denied.
 *
 * @param idToken - Firebase ID token
 */
export async function getAllNeighborhoods(idToken: string): Promise<NearestNeighborhoodResponse[]> {
  return getAuthenticated<NearestNeighborhoodResponse[]>('/neighborhoods', idToken)
}

/**
 * Save a delivery address for the authenticated customer.
 * When isDefault=true, any previous default address is automatically cleared.
 *
 * AC2: Called after neighborhood confirmation to save as default address.
 * AC3: Called after manual neighborhood selection.
 * AC4: Called after GPSLocationPicker pin confirmation.
 *
 * @param idToken - Firebase ID token
 * @param payload - Address data including GPS coords and neighborhoodId
 */
export async function saveCustomerAddress(
  idToken: string,
  payload: SaveAddressPayload,
): Promise<SaveAddressResponse> {
  return postAuthenticatedWithBody<SaveAddressResponse>(
    '/customers/me/addresses',
    idToken,
    payload,
  )
}

// ─── Customer Address Endpoints — Story 3.2 ──────────────────────────────────

export interface CustomerAddressResponse {
  id: string
  customerId: string
  neighborhoodId: string
  lat: number
  lng: number
  label?: string
  isDefault: boolean
  createdAt: string
}

export interface DeleteAddressResponse {
  deleted: boolean
}

async function deleteAuthenticated<T>(path: string, idToken: string): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${idToken}` },
  })

  const json = (await response.json()) as ApiResponse<T> | ApiError

  if (!response.ok) {
    const err = json as ApiError
    throw new Error(err.message ?? 'Unexpected error')
  }

  return (json as ApiResponse<T>).data
}

/**
 * List all saved delivery addresses for the authenticated customer.
 * Returns addresses sorted by default first, then most recent.
 *
 * Story 3.2 AC1/AC2.
 *
 * @param idToken - Firebase ID token
 */
export async function getCustomerAddresses(
  idToken: string,
): Promise<CustomerAddressResponse[]> {
  return getAuthenticated<CustomerAddressResponse[]>(
    '/customers/me/addresses',
    idToken,
  )
}

/**
 * Delete a specific delivery address.
 * Throws if address not found or not owned by customer.
 *
 * Story 3.2 AC3.
 *
 * @param idToken - Firebase ID token
 * @param addressId - UUID of the address to delete
 */
export async function deleteCustomerAddress(
  idToken: string,
  addressId: string,
): Promise<DeleteAddressResponse> {
  return deleteAuthenticated<DeleteAddressResponse>(
    `/customers/me/addresses/${encodeURIComponent(addressId)}`,
    idToken,
  )
}

// ─── Product Endpoints — Story 3.3 ───────────────────────────────────────────

export interface PopularProductsResponse {
  products: Array<{
    id: string
    name: string
    category: string
    price: number
    merchantId: string
    merchantName: string
    merchantPhotoUrl?: string
    isAvailable: boolean
    neighborhoodId: string
  }>
  total: number
}

/**
 * Get popular products for a neighborhood.
 * MVP: sorted by newest available products.
 *
 * Story 3.3 AC5.
 *
 * @param idToken - Firebase ID token
 * @param neighborhoodId - UUID of the neighborhood
 * @param limit - Max products to return (default 10, max 50)
 */
export async function getPopularProducts(
  idToken: string,
  neighborhoodId: string,
  limit: number = 10,
): Promise<PopularProductsResponse> {
  return getAuthenticated<PopularProductsResponse>(
    `/products/popular?neighborhoodId=${encodeURIComponent(neighborhoodId)}&limit=${limit}`,
    idToken,
  )
}

// ─── Recommendations Endpoints — Story 12.1 ────────────────────────────────

export async function getRecommendations(
  idToken: string,
  neighborhoodId: string,
  limit: number = 10,
): Promise<RecommendationsResponse> {
  return getAuthenticated<RecommendationsResponse>(
    `/recommendations/products?neighborhoodId=${encodeURIComponent(neighborhoodId)}&limit=${limit}`,
    idToken,
  )
}

// ─── Reorder Endpoints — Story 3.3 ───────────────────────────────────────────

export interface LastOrderSummaryResponse {
  orderId: string
  itemCount: number
  totalAmount: number
  createdAt: string
}

/**
 * Get the last delivered order summary for the authenticated customer.
 * Returns null if no delivered orders exist.
 *
 * Story 3.3 AC6.
 *
 * @param idToken - Firebase ID token
 */
export async function getLastOrder(
  idToken: string,
): Promise<LastOrderSummaryResponse | null> {
  return getAuthenticated<LastOrderSummaryResponse | null>(
    '/customers/me/last-order',
    idToken,
  )
}

// ─── Search Endpoints — Story 3.4 ────────────────────────────────────────────

export interface SearchProductsResponse {
  products: ProductSummary[]
  total: number
  query: string
}

/**
 * Search products by name across all neighborhood merchants.
 * Uses ILIKE (case-insensitive) on the backend for MVP.
 *
 * Story 3.4 AC1/AC2.
 *
 * @param idToken - Firebase ID token
 * @param neighborhoodId - UUID of the neighborhood
 * @param query - Search query string
 * @param limit - Max results (default 30, max 50)
 */
export async function searchProducts(
  idToken: string,
  neighborhoodId: string,
  query: string,
  limit: number = 30,
): Promise<SearchProductsResponse> {
  return getAuthenticated<SearchProductsResponse>(
    `/products/search?neighborhoodId=${encodeURIComponent(neighborhoodId)}&q=${encodeURIComponent(query)}&limit=${limit}`,
    idToken,
  )
}

// ─── Category Endpoints — Story 3.5 ──────────────────────────────────────────

export interface CategoryProductsResponse {
  products: Array<{
    id: string
    name: string
    category: string
    price: number
    merchantId: string
    merchantName: string
    merchantPhotoUrl?: string
    isAvailable: boolean
    neighborhoodId: string
  }>
  total: number
  category: string
}

/**
 * Get products by category within a neighborhood.
 * Only returns available products from active merchants.
 *
 * Story 3.5 AC2/AC4.
 *
 * @param idToken - Firebase ID token
 * @param neighborhoodId - UUID of the neighborhood
 * @param category - Category key (grocery, dairy, pharmacy, produce, meals)
 * @param limit - Max results (default 30, max 50)
 */
export async function getProductsByCategory(
  idToken: string,
  neighborhoodId: string,
  category: string,
  limit: number = 30,
): Promise<CategoryProductsResponse> {
  return getAuthenticated<CategoryProductsResponse>(
    `/products/by-category?neighborhoodId=${encodeURIComponent(neighborhoodId)}&category=${encodeURIComponent(category)}&limit=${limit}`,
    idToken,
  )
}

// ─── Cart Endpoints — Story 3.6 ──────────────────────────────────────────────

/**
 * Validate cart items availability before checkout.
 * Returns which items are unavailable so the client can highlight them.
 *
 * Story 3.6 AC6/AC9.
 *
 * @param idToken - Firebase ID token
 * @param request - Cart items and neighborhood to validate
 */
export async function validateCart(
  idToken: string,
  request: CartValidationRequest,
): Promise<CartValidationResponse> {
  return postAuthenticatedWithBody<CartValidationResponse>(
    '/cart/validate',
    idToken,
    request,
  )
}

// ─── Reorder Endpoints — Story 3.7 ───────────────────────────────────────────

/**
 * Reorder a previous delivered order.
 * Backend checks item availability and performs merchant substitution.
 * Story 3.7 AC2/AC3/AC4.
 *
 * @param idToken - Firebase ID token
 * @param orderId - UUID of the delivered order to reorder
 */
export async function reorderOrder(
  idToken: string,
  orderId: string,
): Promise<ReorderResponse> {
  return postAuthenticatedWithBody<ReorderResponse>(
    `/orders/${encodeURIComponent(orderId)}/reorder`,
    idToken,
    {},
  )
}

/**
 * Get full details of the last delivered order (items, quantities, prices).
 * Story 3.7 AC8.
 *
 * @param idToken - Firebase ID token
 */
export async function getLastOrderDetail(
  idToken: string,
): Promise<LastOrderDetail | null> {
  return getAuthenticated<LastOrderDetail | null>(
    '/customers/me/last-order/details',
    idToken,
  )
}

// ─── Checkout Endpoints — Story 4.1 ──────────────────────────────────────────

/**
 * Create a new order from the customer's cart.
 * Story 4.1 AC2.
 *
 * @param idToken - Firebase ID token
 * @param payload - Order creation request body
 */
export async function createOrder(
  idToken: string,
  payload: CreateOrderRequest,
): Promise<CreateOrderResponse> {
  return postAuthenticatedWithBody<CreateOrderResponse>(
    '/orders',
    idToken,
    payload,
  )
}

/**
 * Check if the authenticated customer is eligible for the first-order coupon.
 * Story 4.1 AC4.
 *
 * @param idToken - Firebase ID token
 */
export async function checkFirstOrderEligible(
  idToken: string,
): Promise<FirstOrderEligibilityResponse> {
  return getAuthenticated<FirstOrderEligibilityResponse>(
    '/customers/me/first-order-eligible',
    idToken,
  )
}

// ─── COD & Order Detail Endpoints — Story 4.2 ───────────────────────────────

/**
 * Get order detail with COD cash collection info.
 * Story 4.2 AC4.
 */
export async function getOrderDetail(
  idToken: string,
  orderId: string,
): Promise<OrderDetailResponse> {
  return getAuthenticated<OrderDetailResponse>(
    `/orders/${orderId}`,
    idToken,
  )
}

/**
 * Driver confirms COD delivery and records cash collection.
 * Story 4.2 AC3.
 */
export async function confirmCashDelivery(
  idToken: string,
  orderId: string,
  payload: ConfirmCashDeliveryRequest,
): Promise<ConfirmCashDeliveryResponse> {
  return postAuthenticatedWithBody<ConfirmCashDeliveryResponse>(
    `/orders/${orderId}/confirm-cash-delivery`,
    idToken,
    payload,
  )
}

// ─── Digital Payment Endpoints — Story 4.3 ──────────────────────────────────

/**
 * Initiate a digital payment (Vodafone Cash / InstaPay) via Paymob.
 * Story 4.3 AC1.
 *
 * @param idToken - Firebase ID token
 * @param orderId - UUID of the order to pay for
 * @param paymentMethod - 'vodafone_cash' or 'instapay'
 */
export async function initiatePayment(
  idToken: string,
  orderId: string,
  paymentMethod: 'vodafone_cash' | 'instapay',
): Promise<InitiatePaymentResponse> {
  return postAuthenticatedWithBody<InitiatePaymentResponse>(
    '/payments/initiate',
    idToken,
    { orderId, paymentMethod },
  )
}

/**
 * Poll payment status for a digital payment order.
 * Story 4.3 AC2/AC3 — used while waiting for Paymob webhook.
 *
 * @param idToken - Firebase ID token
 * @param orderId - UUID of the order
 */
export async function getPaymentStatus(
  idToken: string,
  orderId: string,
): Promise<PaymentStatusResponse> {
  return getAuthenticated<PaymentStatusResponse>(
    `/payments/${orderId}/status`,
    idToken,
  )
}

// ─── Order Cancellation Endpoints — Story 4.4 ────────────────────────────────

/**
 * Cancel a pending order before any merchant has accepted it.
 * Returns 404 if order not found or not owned by the customer.
 * Returns 409 (ORDER_NOT_CANCELLABLE) if order is past 'pending' status.
 *
 * Story 4.4 AC3.
 *
 * @param idToken - Firebase ID token
 * @param orderId - UUID of the order to cancel
 */
export async function cancelOrder(
  idToken: string,
  orderId: string,
): Promise<CancelOrderResponse> {
  return postAuthenticated<CancelOrderResponse>(
    `/orders/${encodeURIComponent(orderId)}/cancel`,
    idToken,
  )
}

// ─── Order Tracking Endpoints — Story 4.5 ────────────────────────────────────

/**
 * Fetch live tracking state for an order.
 * Returns 404 if order not found or not owned by the customer.
 *
 * Story 4.5 AC3.
 *
 * @param idToken - Firebase ID token
 * @param orderId - UUID of the order to track
 */
export async function getOrderTracking(
  idToken: string,
  orderId: string,
): Promise<OrderTrackingResponse> {
  return getAuthenticated<OrderTrackingResponse>(
    `/orders/${encodeURIComponent(orderId)}/tracking`,
    idToken,
  )
}

/**
 * Returns masked phone display and fallback info for calling the assigned driver.
 * Never exposes the driver's real phone number.
 * Story 7.1 AC2.
 *
 * @param idToken - Firebase ID token
 * @param orderId - UUID of the active order
 */
export async function getCallDriverInfo(
  idToken: string,
  orderId: string,
): Promise<CallDriverResponse> {
  return getAuthenticated<CallDriverResponse>(
    `/orders/${encodeURIComponent(orderId)}/call-driver`,
    idToken,
  )
}

// ─── Driver Assignment Endpoints — Story 6.1 ─────────────────────────────────

/**
 * Driver accepts an order assignment.
 * Validates driver eligibility and builds the pickup route.
 * Returns the full route with ordered merchant stops.
 *
 * Story 6.1 AC3.
 *
 * @param idToken - Firebase ID token (driver)
 * @param orderId - UUID of the order to accept
 */
export async function assignDriver(
  idToken: string,
  orderId: string,
): Promise<AssignDriverResponse> {
  return postAuthenticated<AssignDriverResponse>(
    `/orders/${encodeURIComponent(orderId)}/assign-driver`,
    idToken,
  )
}

// ─── Per-Merchant Pickup Endpoints — Story 6.2 ───────────────────────────────

/**
 * Driver confirms pickup from a single merchant stop.
 * Returns remaining stop count and updated order status.
 * When remainingStops reaches 0, order transitions to picked_up.
 *
 * Story 6.2 AC1, AC2, AC3.
 *
 * @param idToken    - Firebase ID token (driver)
 * @param orderId    - UUID of the order
 * @param merchantId - UUID of the merchant stop being confirmed
 */
export async function confirmPickup(
  idToken: string,
  orderId: string,
  merchantId: string,
): Promise<PickupConfirmationResponse> {
  return postAuthenticatedWithBody<PickupConfirmationResponse>(
    `/orders/${encodeURIComponent(orderId)}/pickup`,
    idToken,
    { merchantId },
  )
}

// ─── Delivery Photo Confirmation — Story 6.3 ─────────────────────────────────

/**
 * Driver submits delivery photo proof.
 * Opens camera on the device (handled by the caller), then sends the image as
 * multipart/form-data to POST /api/v1/orders/:orderId/deliver.
 *
 * Story 6.3 AC1, AC2, AC6.
 *
 * @param idToken     - Firebase ID token (driver)
 * @param orderId     - UUID of the order being delivered
 * @param photoUri    - Local file URI of the captured photo (from ImagePicker)
 * @param mimeType    - MIME type of the photo (e.g. 'image/jpeg')
 */
export async function deliverOrder(
  idToken: string,
  orderId: string,
  photoUri: string,
  mimeType: string,
): Promise<DeliveryConfirmationResponse> {
  const formData = new FormData()
  formData.append('photo', {
    uri: photoUri,
    type: mimeType,
    name: 'delivery-photo.jpg',
  } as unknown as Blob)

  const response = await fetch(`${BASE_URL}/orders/${encodeURIComponent(orderId)}/deliver`, {
    method: 'POST',
    headers: {
      // Do NOT set Content-Type manually for multipart — fetch sets it with the boundary
      Authorization: `Bearer ${idToken}`,
    },
    body: formData,
  })

  const json = (await response.json()) as ApiResponse<DeliveryConfirmationResponse> | ApiError

  if (!response.ok) {
    const err = json as ApiError
    throw new Error(err.message ?? 'Unexpected error')
  }

  return (json as ApiResponse<DeliveryConfirmationResponse>).data
}

// ─── Driver Cashout Endpoints — Story 6.4 ────────────────────────────────────

export interface DriverWalletBalanceResponse {
  balanceEGP: number
  vodafoneCashPhone: string | null
}

export interface DriverCashoutApiResponse {
  cashoutId: string
  status: 'pending' | 'processing' | 'success' | 'failed'
  amountEGP: number
  vodafoneCashPhone: string
  paymobReferenceId: string | null
}

/**
 * Fetch the driver's current wallet balance and masked Vodafone Cash phone.
 * @param idToken - Firebase ID token
 */
export async function getDriverWallet(idToken: string): Promise<DriverWalletBalanceResponse> {
  return getAuthenticated<DriverWalletBalanceResponse>('/driver/me/wallet', idToken)
}

/**
 * Request an instant cashout to Vodafone Cash.
 * @param idToken        - Firebase ID token
 * @param idempotencyKey - UUID generated by client to prevent double-spend
 */
export async function requestDriverCashout(
  idToken: string,
  idempotencyKey: string,
): Promise<DriverCashoutApiResponse> {
  return postAuthenticatedWithBody<DriverCashoutApiResponse>(
    '/driver/me/cashout',
    idToken,
    { idempotencyKey },
  )
}

// ─── Driver Earnings Endpoints — Story 6.5 ───────────────────────────────────

export type DriverEarningsPeriodParam = 'today' | 'week' | 'month'

export interface DriverEarningsSummaryResponse {
  periodEGP: number
  completedOrders: number
  totalDistanceKm: number
  availableBalanceEGP: number
  currency: 'EGP'
  distanceUnit: 'km'
}

export interface DriverEarningsOrderRow {
  orderId: string
  deliveredAt: string
  earningsEGP: number
  distanceKm: number
  pickupAddress: string
  deliveryAddress: string
  orderValueEGP: number
}

export interface DriverEarningsApiResponse {
  summary: DriverEarningsSummaryResponse
  orders: DriverEarningsOrderRow[]
  period: DriverEarningsPeriodParam
  page: number
  pageSize: number
  totalOrders: number
}

/**
 * Fetch earnings summary and order list for a period.
 * @param idToken   - Firebase ID token
 * @param period    - 'today' | 'week' | 'month'
 * @param page      - 1-indexed page (default 1)
 * @param pageSize  - rows per page (default 20)
 */
export async function getDriverEarnings(
  idToken: string,
  period: DriverEarningsPeriodParam,
  page: number = 1,
  pageSize: number = 20,
): Promise<DriverEarningsApiResponse> {
  return getAuthenticated<DriverEarningsApiResponse>(
    `/driver/me/earnings?period=${period}&page=${page}&pageSize=${pageSize}`,
    idToken,
  )
}

// ─── Driver Profile Endpoints — Story 6.6 ────────────────────────────────────

export type DriverTierValue = 'standard' | 'star' | 'vip'

export interface StarDriverBadgeResponse {
  tier: DriverTierValue
  label: string
  isVisible: boolean
}

export interface DriverProfileResponse {
  tier: DriverTierValue
  badge: StarDriverBadgeResponse
}

/**
 * Fetch the driver's current tier and badge visibility.
 * AC2: badge.isVisible is true when tier is 'star' or 'vip'.
 * @param idToken - Firebase ID token (driver)
 */
export async function getDriverProfile(idToken: string): Promise<DriverProfileResponse> {
  return getAuthenticated<DriverProfileResponse>('/driver/me/profile', idToken)
}

// ─── Story 6.7: VIP Driver Tier & Progression Screen ────────────────────────

export interface DriverNextTierGapsResponse {
  ratingsNeededCount: number | null
  ratingGap: number
  completionRateGap: number | null
  tenureMonthsGap: number | null
}

export interface DriverTierProgressApiResponse {
  currentTier: 'standard' | 'star' | 'vip'
  rollingRating50: number | null
  rollingRating200: number | null
  ratedDeliveryCount: number
  completionRate: number
  tenureMonths: number
  nextTierGaps: DriverNextTierGapsResponse | null
}

/**
 * Fetch the driver's full tier-progression metrics for the مستواك كسائق screen.
 * AC1–3: Returns current tier, rating averages, rated delivery count,
 *        completion rate, tenure, and next-tier criterion gaps.
 * @param idToken - Firebase ID token (driver)
 */
export async function getDriverTierProgress(idToken: string): Promise<DriverTierProgressApiResponse> {
  return getAuthenticated<DriverTierProgressApiResponse>('/driver/me/tier-progress', idToken)
}

// ─── Order Rating — Story 7.2 ─────────────────────────────────────────────────

export interface RateOrderRequest {
  /** Emoji rating value 1–5 */
  value: 1 | 2 | 3 | 4 | 5
  /** Optional free-text review */
  review?: string
}

export interface RateOrderApiResponse {
  orderId: string
  value: 1 | 2 | 3 | 4 | 5
  driverAvgRating: number
  driverRatedDeliveryCount: number
}

/**
 * Submit a one-tap emoji rating for a delivered order.
 * Story 7.2 AC2.
 * @param idToken  - Firebase ID token (customer)
 * @param orderId  - UUID of the delivered order to rate
 * @param request  - { value: 1–5, review?: string }
 */
export async function rateOrder(
  idToken: string,
  orderId: string,
  request: RateOrderRequest,
): Promise<RateOrderApiResponse> {
  return postAuthenticatedWithBody<RateOrderApiResponse>(
    `/orders/${encodeURIComponent(orderId)}/rate`,
    idToken,
    request,
  )
}

// ─── Referral Endpoints — Story 7.3 ──────────────────────────────────────────

export interface ReferralCodeApiResponse {
  code: string
  shareUrl: string
}

export interface ApplyReferralApiResponse {
  applied: boolean
  referrerId?: string
}

export interface ReferralRewardsApiResponse {
  totalEarned: number
  rewards: Array<{ id: string; amountEGP: number; creditedAt: string }>
}

/**
 * Get or create the authenticated customer's referral code.
 * Returns the code and a native share URL (hamama-customer://ref/:code).
 * Idempotent — safe to call multiple times.
 *
 * Story 7.3 AC1.
 *
 * @param idToken - Firebase ID token (customer)
 */
export async function getReferralCode(idToken: string): Promise<ReferralCodeApiResponse> {
  return getAuthenticated<ReferralCodeApiResponse>('/referrals/me/code', idToken)
}

/**
 * Attribute a referral code to the authenticated new customer.
 * Must be called right after OTP registration completes.
 * Fails gracefully for existing users, self-referral, and invalid codes.
 *
 * Story 7.3 AC2.
 *
 * @param idToken - Firebase ID token (customer)
 * @param code    - Referral code string (e.g. "ABC12345")
 */
export async function applyReferralCode(
  idToken: string,
  code: string,
): Promise<ApplyReferralApiResponse> {
  return postAuthenticatedWithBody<ApplyReferralApiResponse>(
    '/referrals/apply',
    idToken,
    { code },
  )
}

/**
 * Get the authenticated customer's earned referral rewards.
 *
 * Story 7.3 AC4.
 *
 * @param idToken - Firebase ID token (customer)
 */
export async function getReferralRewards(idToken: string): Promise<ReferralRewardsApiResponse> {
  return getAuthenticated<ReferralRewardsApiResponse>('/referrals/me/rewards', idToken)
}

// ─── First-Order Delight — Story 7.4 ─────────────────────────────────────────

/**
 * Acknowledge that the customer has seen the first-order delight animation.
 * Sets the server-backed lifetime flag; the overlay will not appear again.
 *
 * Story 7.4 AC2.
 *
 * @param idToken - Firebase ID token (customer)
 * @param orderId - UUID of the first delivered order
 */
export async function ackFirstOrderDelight(
  idToken: string,
  orderId: string,
): Promise<AckFirstOrderDelightResponse> {
  return postAuthenticated<AckFirstOrderDelightResponse>(
    `/orders/${encodeURIComponent(orderId)}/delight-ack`,
    idToken,
  )
}

// ─── Merchant Earnings Endpoints — Story 8.1 ─────────────────────────────────

export type MerchantEarningsPeriodParam = 'today' | 'week' | 'month'

export interface MerchantEarningsSummaryResponse {
  completedOrders: number
  grossSalesEGP: number
  platformFeeEGP: number
  netEarningsEGP: number
  currency: 'EGP'
}

export interface MerchantCompletedOrderRow {
  orderId: string
  customerFirstName: string
  itemCount: number
  orderTotalEGP: number
  deliveredAt: string
}

export interface MerchantOrderDetailItemRow {
  productName: string
  quantity: number
  unitPriceEGP: number
  lineTotalEGP: number
}

export interface MerchantOrderDetailApiResponse {
  orderId: string
  items: MerchantOrderDetailItemRow[]
  grossOrderEGP: number
  deliveryFeeEGP: number
  platformFeeEGP: number
  netEarningEGP: number
  deliveredAt: string
}

export interface MerchantEarningsApiResponse {
  summary: MerchantEarningsSummaryResponse
  orders: MerchantCompletedOrderRow[]
  period: MerchantEarningsPeriodParam
  page: number
  pageSize: number
  totalOrders: number
}

/**
 * Fetch merchant earnings summary and completed order list for a period.
 * @param idToken   - Firebase ID token (merchant)
 * @param period    - 'today' | 'week' | 'month'
 * @param page      - 1-indexed page (default 1)
 * @param pageSize  - rows per page (default 20)
 */
export async function getMerchantEarnings(
  idToken: string,
  period: MerchantEarningsPeriodParam,
  page: number = 1,
  pageSize: number = 20,
): Promise<MerchantEarningsApiResponse> {
  return getAuthenticated<MerchantEarningsApiResponse>(
    `/merchant/earnings?period=${period}&page=${page}&pageSize=${pageSize}`,
    idToken,
  )
}

// ─── Merchant Subscription Endpoints — Story 8.2 ─────────────────────────────

/**
 * Fetch the authenticated merchant's subscription tier, renewal info, and
 * tier comparison table.
 *
 * Story 8.2 AC1/AC2/AC3/AC5.
 *
 * @param idToken - Firebase ID token (merchant)
 */
export async function getMerchantSubscription(
  idToken: string,
): Promise<MerchantSubscriptionResponse> {
  return getAuthenticated<MerchantSubscriptionResponse>(
    '/merchant/subscription',
    idToken,
  )
}

/**
 * Initiate a Paymob premium subscription payment for the authenticated merchant.
 * Returns the paymentToken to pass to the Paymob SDK/iframe.
 *
 * Story 8.2 AC4.
 *
 * @param idToken - Firebase ID token (merchant)
 */
export async function initiateSubscriptionUpgrade(
  idToken: string,
): Promise<SubscriptionUpgradeInitResponse> {
  return postAuthenticated<SubscriptionUpgradeInitResponse>(
    '/merchant/subscription/upgrade',
    idToken,
  )
}

// ─── Scheduled Orders — Story 11.2 ──────────────────────────────────────────

import type {
  CreateScheduledOrderRequest,
  ScheduledOrderResponse,
  UpdateScheduledOrderRequest,
  CancelScheduledOrderResponse,
} from '@hamama/shared-types'

export async function createScheduledOrder(
  idToken: string,
  payload: CreateScheduledOrderRequest,
): Promise<ScheduledOrderResponse> {
  return postAuthenticatedWithBody<ScheduledOrderResponse>(
    '/orders/schedule',
    idToken,
    payload,
  )
}

export async function getScheduledOrders(idToken: string): Promise<ScheduledOrderResponse[]> {
  return getAuthenticated<ScheduledOrderResponse[]>('/orders/scheduled', idToken)
}

export async function updateScheduledOrderTime(
  idToken: string,
  id: string,
  payload: UpdateScheduledOrderRequest,
): Promise<ScheduledOrderResponse> {
  const response = await fetch(`${BASE_URL}/orders/scheduled/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  })
  const json = (await response.json()) as ApiResponse<ScheduledOrderResponse> | ApiError
  if (!response.ok) throw new Error((json as ApiError).message ?? 'Unexpected error')
  return (json as ApiResponse<ScheduledOrderResponse>).data
}

export async function cancelScheduledOrder(
  idToken: string,
  id: string,
): Promise<CancelScheduledOrderResponse> {
  const response = await fetch(`${BASE_URL}/orders/scheduled/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${idToken}` },
  })
  const json = (await response.json()) as ApiResponse<CancelScheduledOrderResponse> | ApiError
  if (!response.ok) throw new Error((json as ApiError).message ?? 'Unexpected error')
  return (json as ApiResponse<CancelScheduledOrderResponse>).data
}

// ─── Group Cart Endpoints — Story 11.3 ───────────────────────────────────────

/** POST /group-cart — Create a new group cart session. Returns token + deep link. */
export async function createGroupCart(idToken: string): Promise<CreateGroupCartResponse> {
  const response = await fetch(`${BASE_URL}/group-cart`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
  })
  const json = (await response.json()) as ApiResponse<CreateGroupCartResponse> | ApiError
  if (!response.ok) throw new Error((json as ApiError).message ?? 'Unexpected error')
  return (json as ApiResponse<CreateGroupCartResponse>).data
}

/** GET /group-cart/:token — Get current group cart state. */
export async function getGroupCart(idToken: string, token: string): Promise<GroupCartResponse> {
  const response = await fetch(`${BASE_URL}/group-cart/${token}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  })
  const json = (await response.json()) as ApiResponse<GroupCartResponse> | ApiError
  if (!response.ok) throw new Error((json as ApiError).message ?? 'Unexpected error')
  return (json as ApiResponse<GroupCartResponse>).data
}

/** POST /group-cart/:token/join — Join a group cart as a participant. */
export async function joinGroupCart(idToken: string, token: string): Promise<JoinGroupCartResponse> {
  const response = await fetch(`${BASE_URL}/group-cart/${token}/join`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
  })
  const json = (await response.json()) as ApiResponse<JoinGroupCartResponse> | ApiError
  if (!response.ok) throw new Error((json as ApiError).message ?? 'Unexpected error')
  return (json as ApiResponse<JoinGroupCartResponse>).data
}

/** POST /group-cart/:token/items — Add an item to the group cart. */
export async function addGroupCartItem(
  idToken: string,
  token: string,
  payload: AddGroupCartItemRequest,
): Promise<GroupCartItemMutationResponse> {
  const response = await fetch(`${BASE_URL}/group-cart/${token}/items`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const json = (await response.json()) as ApiResponse<GroupCartItemMutationResponse> | ApiError
  if (!response.ok) throw new Error((json as ApiError).message ?? 'Unexpected error')
  return (json as ApiResponse<GroupCartItemMutationResponse>).data
}

/** DELETE /group-cart/:token/items/:itemId — Remove own item from the group cart. */
export async function removeGroupCartItem(
  idToken: string,
  token: string,
  itemId: string,
): Promise<GroupCartItemMutationResponse> {
  const response = await fetch(`${BASE_URL}/group-cart/${token}/items/${itemId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${idToken}` },
  })
  const json = (await response.json()) as ApiResponse<GroupCartItemMutationResponse> | ApiError
  if (!response.ok) throw new Error((json as ApiError).message ?? 'Unexpected error')
  return (json as ApiResponse<GroupCartItemMutationResponse>).data
}

/** POST /group-cart/:token/checkout — Creator checks out the group cart. */
export async function checkoutGroupCart(
  idToken: string,
  token: string,
  payload: { deliveryAddressId: string; paymentMethod: string },
): Promise<GroupCartCheckoutResponse> {
  const response = await fetch(`${BASE_URL}/group-cart/${token}/checkout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const json = (await response.json()) as ApiResponse<GroupCartCheckoutResponse> | ApiError
  if (!response.ok) throw new Error((json as ApiError).message ?? 'Unexpected error')
  return (json as ApiResponse<GroupCartCheckoutResponse>).data
}

// ─── Loyalty Endpoints — Story 11.4 ───────────────────────────────────────────

export interface LoyaltyBalanceApiResponse {
  balance: number
  expiresAt: string | null
  daysUntilExpiry: number | null
}

export interface LoyaltyTransactionItem {
  id: string
  type: 'earned' | 'redeemed' | 'expired'
  amount: number
  orderId: string | null
  note: string | null
  createdAt: string
}

export interface LoyaltyHistoryApiResponse {
  balance: number
  total: number
  page: number
  pageSize: number
  transactions: LoyaltyTransactionItem[]
}

/** GET /loyalty/balance — Fetch the authenticated customer's loyalty balance. */
export async function getLoyaltyBalance(idToken: string): Promise<LoyaltyBalanceApiResponse> {
  return getAuthenticated<LoyaltyBalanceApiResponse>('/loyalty/balance', idToken)
}

/** GET /loyalty/history — Fetch paginated loyalty transaction history. */
export async function getLoyaltyHistory(
  idToken: string,
  page = 1,
  pageSize = 20,
): Promise<LoyaltyHistoryApiResponse> {
  return getAuthenticated<LoyaltyHistoryApiResponse>(
    `/loyalty/history?page=${page}&pageSize=${pageSize}`,
    idToken,
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Flash Deals — Story 11.5: عروض فلاش
// ─────────────────────────────────────────────────────────────────────────────

export interface FlashDealApiItem {
  id: string
  merchantId: string
  merchantName: string
  productId: string
  productName: string
  discountPercent: number
  originalPrice: number
  dealPrice: number
  note: string | null
  status: 'active' | 'expired' | 'cancelled'
  startsAt: string
  expiresAt: string
  createdAt: string
}

export interface FlashDealsApiResponse {
  deals: FlashDealApiItem[]
}

export interface CreateFlashDealApiRequest {
  productId: string
  discountPercent: number
  durationHours: 1 | 2 | 4 | 8
  note?: string
}

/** POST /merchant/flash-deals — create a new flash deal (merchant) */
export async function createFlashDeal(
  idToken: string,
  dto: CreateFlashDealApiRequest,
): Promise<FlashDealApiItem> {
  return postAuthenticatedWithBody<FlashDealApiItem>('/merchant/flash-deals', idToken, dto)
}

/** GET /merchant/flash-deals — list merchant's own deals */
export async function getMerchantFlashDeals(idToken: string): Promise<FlashDealsApiResponse> {
  return getAuthenticated<FlashDealsApiResponse>('/merchant/flash-deals', idToken)
}

/** DELETE /merchant/flash-deals/:id — cancel a deal early */
export async function cancelFlashDeal(idToken: string, dealId: string): Promise<FlashDealApiItem> {
  return deleteAuthenticated<FlashDealApiItem>(`/merchant/flash-deals/${dealId}`, idToken)
}

/** GET /flash-deals/active — active deals in customer's neighborhood */
export async function getActiveFlashDeals(
  idToken: string,
  neighborhoodId: string,
): Promise<FlashDealsApiResponse> {
  return getAuthenticated<FlashDealsApiResponse>(
    `/flash-deals/active?neighborhoodId=${encodeURIComponent(neighborhoodId)}`,
    idToken,
  )
}

// ─── Recipes Endpoints — Story 12.2 ──────────────────────────────────────────

/**
 * List active recipes with estimated total price for a neighborhood.
 * GET /api/v1/recipes?neighborhoodId=<uuid>
 */
export async function getRecipes(
  idToken: string,
  neighborhoodId: string,
): Promise<RecipesResponse> {
  return getAuthenticated<RecipesResponse>(
    `/recipes?neighborhoodId=${encodeURIComponent(neighborhoodId)}`,
    idToken,
  )
}

/**
 * Map recipe ingredients to available neighborhood products.
 * POST /api/v1/recipes/:id/map
 */
export async function mapRecipe(
  idToken: string,
  recipeId: string,
  neighborhoodId: string,
): Promise<RecipeMappingResult> {
  return postAuthenticatedWithBody<RecipeMappingResult>(
    `/recipes/${encodeURIComponent(recipeId)}/map`,
    idToken,
    { neighborhoodId },
  )
}

// ─── Voice Orders Endpoints — Story 12.3 ─────────────────────────────────────

/**
 * Parse Arabic voice transcript into product candidates.
 * POST /api/v1/voice-orders/parse
 */
export async function parseVoiceOrder(
  idToken: string,
  transcript: string,
  neighborhoodId: string,
): Promise<VoiceParseResponse> {
  return postAuthenticatedWithBody<VoiceParseResponse>(
    '/voice-orders/parse',
    idToken,
    { transcript, neighborhoodId },
  )
}

// ─── Corporate Catering Endpoints — Story 12.4 ───────────────────────────────

/**
 * List corporate accounts the current customer manages.
 * GET /api/v1/corporate/me
 */
export async function getMyCorporateAccounts(
  idToken: string,
): Promise<MyCorporateAccountsResponse> {
  return getAuthenticated<MyCorporateAccountsResponse>('/corporate/me', idToken)
}

/**
 * Validate a corporate catering order against account limits.
 * Returns { ok, violations[] } — does NOT create the order.
 * POST /api/v1/corporate/orders/validate
 */
export async function validateCorporateOrder(
  idToken: string,
  payload: import('@hamama/shared-types').CorporateCateringOrderRequest,
): Promise<CorporateCheckoutValidation> {
  return postAuthenticatedWithBody<CorporateCheckoutValidation>(
    '/corporate/orders/validate',
    idToken,
    payload,
  )
}

/**
 * Create a corporate catering order (re-validates limits server-side).
 * POST /api/v1/corporate/orders
 */
export async function createCorporateOrder(
  idToken: string,
  payload: import('@hamama/shared-types').CorporateCateringOrderRequest,
): Promise<CorporateOrderResponse> {
  return postAuthenticatedWithBody<CorporateOrderResponse>(
    '/corporate/orders',
    idToken,
    payload,
  )
}

/**
 * List all corporate accounts (admin).
 * GET /api/v1/admin/corporate-accounts
 */
export async function adminListCorporateAccounts(
  idToken: string,
): Promise<AdminCorporateAccountsResponse> {
  return getAuthenticated<AdminCorporateAccountsResponse>(
    '/admin/corporate-accounts',
    idToken,
  )
}

/**
 * Create a corporate account (admin).
 * POST /api/v1/admin/corporate-accounts
 */
export async function adminCreateCorporateAccount(
  idToken: string,
  payload: import('@hamama/shared-types').CreateCorporateAccountRequest,
): Promise<CorporateAccountResponse> {
  return postAuthenticatedWithBody<CorporateAccountResponse>(
    '/admin/corporate-accounts',
    idToken,
    payload,
  )
}

/**
 * Invite a member to a corporate account (admin).
 * POST /api/v1/admin/corporate-accounts/:id/members
 */
export async function adminInviteCorporateMember(
  idToken: string,
  accountId: string,
  payload: import('@hamama/shared-types').InviteMemberRequest,
): Promise<InviteMemberResponse> {
  return postAuthenticatedWithBody<InviteMemberResponse>(
    `/admin/corporate-accounts/${encodeURIComponent(accountId)}/members`,
    idToken,
    payload,
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Hamama Pay Wallet — Story 12.5: Wallet Ledger & Top-Up
// ─────────────────────────────────────────────────────────────────────────────

import type {
  WalletResponse,
  WalletTopUpResponse,
  WalletTransactionPage,
} from '@hamama/shared-types'

/**
 * GET /api/v1/wallet/me
 * Returns current wallet balance + last 20 transactions.
 */
export async function getWallet(idToken: string): Promise<WalletResponse> {
  return getAuthenticated<WalletResponse>('/wallet/me', idToken)
}

/**
 * POST /api/v1/wallet/top-up
 * Initiates a Hamama Pay top-up via Paymob iframe.
 * Returns { paymobIframeUrl, internalRef }.
 */
export async function topUpWallet(
  idToken: string,
  amountEgp: number,
): Promise<WalletTopUpResponse> {
  return postAuthenticatedWithBody<WalletTopUpResponse>(
    '/wallet/top-up',
    idToken,
    { amountEgp },
  )
}

/**
 * GET /api/v1/wallet/transactions?limit=N&cursor=...
 * Returns cursor-paginated wallet transaction history.
 */
export async function getWalletTransactions(
  idToken: string,
  cursor?: string,
  limit = 20,
): Promise<WalletTransactionPage> {
  const params = new URLSearchParams()
  params.set('limit', String(limit))
  if (cursor) params.set('cursor', cursor)
  return getAuthenticated<WalletTransactionPage>(
    `/wallet/transactions?${params.toString()}`,
    idToken,
  )
}

// ─── Story 12.8: Multi-City Expansion Controls ────────────────────────────────

import type {
  CityByGpsResponse,
  WaitlistSignupRequest,
  WaitlistSignupResponse,
} from '@hamama/shared-types'

/**
 * GET /api/v1/cities/by-gps?lat=&lng=
 * Returns city launchStatus + nearest neighborhoodId for pre-launch routing.
 * No auth required — called before login.
 */
export async function getCityByGps(
  lat: number,
  lng: number,
): Promise<CityByGpsResponse> {
  const params = new URLSearchParams({ lat: String(lat), lng: String(lng) })
  const response = await fetch(`${BASE_URL}/cities/by-gps?${params.toString()}`)
  const json = (await response.json()) as { data: CityByGpsResponse } | ApiError
  if (!response.ok) throw new Error((json as ApiError).message ?? 'City lookup failed')
  return (json as { data: CityByGpsResponse }).data
}

/**
 * POST /api/v1/cities/waitlist
 * Register phone for pre-launch city waitlist.
 * No auth required.
 */
export async function registerCityWaitlist(
  dto: WaitlistSignupRequest,
): Promise<WaitlistSignupResponse> {
  return post<WaitlistSignupResponse>('/cities/waitlist', dto)
}

// ─── Driver Location Endpoints — Story 13.1 ──────────────────────────────────

import type { DriverLocationUpdate, PushDriverLocationRequest } from '@hamama/shared-types'

/**
 * POST /api/v1/driver/location
 * Driver app pushes current GPS coordinates for an active order.
 */
export async function pushDriverLocation(
  idToken: string,
  dto: PushDriverLocationRequest,
): Promise<DriverLocationUpdate> {
  return postAuthenticatedWithBody<DriverLocationUpdate>('/driver/location', idToken, dto)
}

/**
 * GET /api/v1/orders/:orderId/driver-location
 * Customer app polls driver position; returns null when stale or unavailable.
 */
export async function getDriverLocation(
  idToken: string,
  orderId: string,
): Promise<DriverLocationUpdate | null> {
  return getAuthenticated<DriverLocationUpdate | null>(
    `/orders/${encodeURIComponent(orderId)}/driver-location`,
    idToken,
  )
}

// ─── Merchant Analytics Endpoints — Story 13.2 ───────────────────────────────

import type { MerchantAnalyticsSummary, AnalyticsPeriodDays } from '@hamama/shared-types'

/**
 * GET /api/v1/merchant/analytics?days=7|30|90
 * Returns aggregated sales analytics for the authenticated merchant.
 */
export async function getMerchantAnalytics(
  idToken: string,
  days: AnalyticsPeriodDays = 30,
): Promise<MerchantAnalyticsSummary> {
  return getAuthenticated<MerchantAnalyticsSummary>(
    `/merchant/analytics?days=${days}`,
    idToken,
  )
}

// ─── Story 13-3: Meeza Card & Saved Card Payments ──────────────────────────────
import type {
  GetSavedCardsResponse,
  InitiateCardPaymentRequest,
  InitiateCardPaymentResponse,
  ChargeSavedCardRequest,
  ChargeSavedCardResponse,
  InternationalCardPaymentInitResponse,
} from '@hamama/shared-types'

export async function initiateCardPayment(
  idToken: string,
  dto: InitiateCardPaymentRequest,
): Promise<InitiateCardPaymentResponse> {
  return postAuthenticatedWithBody<InitiateCardPaymentResponse>('/payments/card/initiate', idToken, dto)
}

export async function getSavedCards(idToken: string): Promise<GetSavedCardsResponse> {
  return getAuthenticated<GetSavedCardsResponse>('/saved-cards', idToken)
}

export async function deleteSavedCard(idToken: string, cardId: string): Promise<void> {
  await deleteAuthenticated<{ deleted: boolean }>(`/saved-cards/${encodeURIComponent(cardId)}`, idToken)
}

export async function chargeSavedCard(
  idToken: string,
  dto: ChargeSavedCardRequest,
): Promise<ChargeSavedCardResponse> {
  return postAuthenticatedWithBody<ChargeSavedCardResponse>('/payments/card/charge-saved', idToken, dto)
}

// ─── Story 14-1: International Card Payments (Visa/Mastercard) ────────────────

/**
 * Initiate an international Visa/Mastercard card payment via Paymob iframe.
 * Returns paymentToken and iframeUrl for WebView display.
 * SECURITY: No card data stored on Hamama servers — PCI-DSS scope minimisation.
 *
 * @param idToken - Firebase ID token (customer)
 * @param orderId - UUID of the order with `international_card` paymentMethod
 */
export async function initiateInternationalCardPayment(
  idToken: string,
  orderId: string,
): Promise<InternationalCardPaymentInitResponse> {
  return postAuthenticatedWithBody<InternationalCardPaymentInitResponse>(
    '/payments/intl-card/initiate',
    idToken,
    { orderId },
  )
}

// ─── Story 13-4: Notification Preferences Center ─────────────────────────────
import type {
  GetNotificationPreferencesResponse,
  UpdateNotificationPreferencesRequest,
} from '@hamama/shared-types'

export async function getNotificationPreferences(
  idToken: string,
): Promise<GetNotificationPreferencesResponse> {
  return getAuthenticated<GetNotificationPreferencesResponse>('/notification-preferences', idToken)
}

export async function updateNotificationPreferences(
  idToken: string,
  dto: UpdateNotificationPreferencesRequest,
): Promise<GetNotificationPreferencesResponse> {
  const response = await fetch(`${BASE_URL}/notification-preferences`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(dto),
  })
  const json = (await response.json()) as { data: GetNotificationPreferencesResponse } | { statusCode: number; message: string }
  if (!response.ok) throw new Error((json as { message: string }).message ?? 'Unexpected error')
  return (json as { data: GetNotificationPreferencesResponse }).data
}

// ─── Story 13-5: Admin BI Reports ────────────────────────────────────────────
import type {
  GetCityKpiResponse,
  GetRetentionResponse,
  GetDriverPayoutsResponse,
  GetNeighborhoodFunnelResponse,
} from '@hamama/shared-types'

export async function getAdminCityKpi(
  idToken: string,
  cityId: string,
  days: number,
): Promise<GetCityKpiResponse> {
  return getAuthenticated<GetCityKpiResponse>(
    `/admin/bi/city-kpi?cityId=${encodeURIComponent(cityId)}&days=${days}`,
    idToken,
  )
}

export async function getAdminRetention(
  idToken: string,
  cityId: string,
): Promise<GetRetentionResponse> {
  return getAuthenticated<GetRetentionResponse>(
    `/admin/bi/retention?cityId=${encodeURIComponent(cityId)}`,
    idToken,
  )
}

export async function getAdminDriverPayouts(
  idToken: string,
  cityId: string,
  days: number,
): Promise<GetDriverPayoutsResponse> {
  return getAuthenticated<GetDriverPayoutsResponse>(
    `/admin/bi/driver-payouts?cityId=${encodeURIComponent(cityId)}&days=${days}`,
    idToken,
  )
}

export async function getAdminNeighborhoodFunnel(
  idToken: string,
  neighborhoodId: string,
): Promise<GetNeighborhoodFunnelResponse> {
  return getAuthenticated<GetNeighborhoodFunnelResponse>(
    `/admin/bi/neighborhood-funnel?neighborhoodId=${encodeURIComponent(neighborhoodId)}`,
    idToken,
  )
}

// ─── Story 14-2: Driver Earnings Gamification ────────────────────────────────

import type {
  DriverChallengesSummary,
  AdminDriverChallengeRow,
  DriverChallengeDefinition,
} from '@hamama/shared-types'

/**
 * Get the current driver's active challenge progress.
 * @param idToken - Firebase ID token (driver)
 */
export async function getDriverChallenges(
  idToken: string,
): Promise<DriverChallengesSummary> {
  return getAuthenticated<DriverChallengesSummary>('/driver/challenges', idToken)
}

/**
 * Admin: list all challenge definitions with participation counts.
 * @param idToken - Firebase ID token (admin)
 */
export async function getAdminDriverChallenges(
  idToken: string,
): Promise<AdminDriverChallengeRow[]> {
  return getAuthenticated<AdminDriverChallengeRow[]>('/admin/driver-challenges', idToken)
}

/**
 * Admin: deactivate a challenge definition immediately.
 * @param idToken     - Firebase ID token (admin)
 * @param challengeId - UUID of the challenge to deactivate
 */
export async function deactivateAdminDriverChallenge(
  idToken: string,
  challengeId: string,
): Promise<DriverChallengeDefinition> {
  return patchAuthenticated<DriverChallengeDefinition>(
    `/admin/driver-challenges/${encodeURIComponent(challengeId)}/deactivate`,
    idToken,
    {},
  )
}

// ─── Story 14-3: Live Kitchen Streaming ──────────────────────────────────────

import type {
  StartStreamResponse,
  JoinStreamResponse,
  NeighborhoodStreamsResponse,
  MerchantStreamHistoryResponse,
} from '@hamama/shared-types'

/**
 * Merchant starts a live stream.
 * Returns Agora channel id + short-lived publisher token.
 * @param idToken - Firebase ID token (merchant)
 */
export async function startLiveStream(idToken: string): Promise<StartStreamResponse> {
  return postAuthenticated<StartStreamResponse>('/merchant/stream/start', idToken)
}

/**
 * Merchant ends their live stream.
 * @param idToken  - Firebase ID token (merchant)
 * @param streamId - UUID of the stream to end
 */
export async function endLiveStream(idToken: string, streamId: string): Promise<void> {
  await fetch(`${BASE_URL}/merchant/stream/${encodeURIComponent(streamId)}/end`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${idToken}` },
  })
}

/**
 * Merchant toggles the save-recording flag on an active stream.
 * @param idToken       - Firebase ID token (merchant)
 * @param streamId      - UUID of the stream
 * @param saveRecording - true to save last 24h as VOD; false = live only (default)
 */
export async function updateStreamSaveRecording(
  idToken: string,
  streamId: string,
  saveRecording: boolean,
): Promise<void> {
  await fetch(`${BASE_URL}/merchant/stream/${encodeURIComponent(streamId)}/save-recording`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ saveRecording }),
  })
}

/**
 * Merchant retrieves their past broadcast history (last 50 sessions).
 * @param idToken - Firebase ID token (merchant)
 */
export async function getMerchantStreamHistory(
  idToken: string,
): Promise<MerchantStreamHistoryResponse> {
  return getAuthenticated<MerchantStreamHistoryResponse>('/merchant/stream/history', idToken)
}

/**
 * Customer discovers active streams in their neighborhood.
 * Used by useNeighborhoodStreams hook (15s polling).
 * @param neighborhoodId - UUID of the neighborhood
 */
export async function getNeighborhoodStreams(
  neighborhoodId: string,
): Promise<NeighborhoodStreamsResponse> {
  const response = await fetch(
    `${BASE_URL}/neighborhoods/${encodeURIComponent(neighborhoodId)}/streams`,
  )
  const json = (await response.json()) as ApiResponse<NeighborhoodStreamsResponse> | ApiError
  if (!response.ok) {
    throw new Error((json as ApiError).message ?? 'Unexpected error')
  }
  return (json as ApiResponse<NeighborhoodStreamsResponse>).data
}

/**
 * Customer joins a live stream — generates subscriber Agora token, increments viewer count.
 * Token expires in 1 hour; re-call to renew silently.
 * @param idToken  - Firebase ID token (customer)
 * @param streamId - UUID of the stream to join
 */
export async function joinLiveStream(
  idToken: string,
  streamId: string,
): Promise<JoinStreamResponse> {
  return postAuthenticated<JoinStreamResponse>(
    `/stream/${encodeURIComponent(streamId)}/join`,
    idToken,
  )
}

/**
 * Customer leaves a live stream — decrements viewer count.
 * Best-effort; fire-and-forget on screen unmount.
 * @param idToken  - Firebase ID token (customer)
 * @param streamId - UUID of the stream to leave
 */
export async function leaveLiveStream(idToken: string, streamId: string): Promise<void> {
  await fetch(`${BASE_URL}/stream/${encodeURIComponent(streamId)}/leave`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}` },
  })
}
