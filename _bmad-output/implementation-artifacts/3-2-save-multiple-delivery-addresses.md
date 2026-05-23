# Story 3.2: Save Multiple Delivery Addresses

Status: done

## Story

As a customer,
I want to save and name multiple delivery addresses (Home, Work, Other),
So that I can switch between addresses for different orders without re-entering location every time.

## Acceptance Criteria

### AC1 — Add New Address from Profile
**Given** a customer adding a new address from their profile
**When** they tap "إضافة عنوان جديد"
**Then** `GPSLocationPicker` opens (reuse existing component from Story 3.1)
**And** after confirming the pin, a single text field appears for an optional label (المنزل / العمل / Other or custom)
**And** the address is saved with GPS coordinates, neighborhoodId, and label

### AC2 — Address List at Checkout (Pre-Selection)
**Given** a customer with multiple saved addresses at checkout
**When** the checkout flow begins
**Then** a list of saved addresses with labels is shown for one-tap selection
**And** the previously used (default) address is pre-selected

> Note: Full checkout flow is Story 4-1. This story only provides the address list API + reusable `AddressList` component. Checkout integration deferred to 4-1.

### AC3 — Delete Address (Swipe + Confirm)
**Given** a customer who wants to remove a saved address
**When** they swipe left on the address
**Then** a delete confirmation dialog appears (two-tap: swipe + confirm)
**And** the address is removed after confirmation

## Tasks / Subtasks

### Backend

- [ ] Task 1 (AC1, AC2): Add `GET /api/v1/customers/me/addresses` endpoint
  - [ ] 1.1 Add `getAddresses(customerId)` to `CustomersService` — returns all addresses sorted by `[isDefault DESC, createdAt DESC]`
  - [ ] 1.2 Add `@Get('addresses')` route to `CustomersController`
  - [ ] 1.3 Returns `{ data: CustomerAddress[] }` via TransformInterceptor

- [ ] Task 2 (AC3): Add `DELETE /api/v1/customers/me/addresses/:addressId` endpoint
  - [ ] 2.1 Add `deleteAddress(customerId, addressId)` to `CustomersService`
  - [ ] 2.2 Must verify address belongs to this customer before deleting (ownership check)
  - [ ] 2.3 If deleted address was `isDefault=true`, do NOT auto-promote another — customer must choose manually
  - [ ] 2.4 Return `{ data: { deleted: boolean } }` — return `deleted: true` on success, throw `NotFoundException` with code `ADDRESS_NOT_FOUND` if not found or not owned
  - [ ] 2.5 Add `@Delete('addresses/:addressId')` route in controller with `@Param('addressId', ParseUUIDPipe)`

### API Client

- [ ] Task 3 (AC1, AC2, AC3): Add typed API client functions in `@hamama/api-client`
  - [ ] 3.1 `getCustomerAddresses(idToken): Promise<CustomerAddress[]>` — `GET /customers/me/addresses`
  - [ ] 3.2 `deleteCustomerAddress(idToken, addressId): Promise<{ deleted: boolean }>` — `DELETE /customers/me/addresses/:addressId`
  - [ ] 3.3 Add `deleteAuthenticated<T>(path, idToken)` helper (HTTP DELETE with Bearer token)

### Shared Types

- [ ] Task 4 (AC3): Add `DeleteAddressResponse` to `@hamama/shared-types`
  - [ ] 4.1 Add `export interface DeleteAddressResponse { deleted: boolean }` to `customer.types.ts`

### React Query Keys

- [ ] Task 5 (AC1, AC2, AC3): Add address query keys to `apps/customer/constants/query-keys.ts`
  - [ ] 5.1 Add `ADDRESS_KEYS.list` — `['addresses', 'list']` (for address list cache)
  - [ ] 5.2 Add `ADDRESS_KEYS.detail(id)` — `['addresses', 'detail', id]` (for potential detail use)

### Customer App — Screens & Components

- [ ] Task 6 (AC1): Create "Add Address" flow (GPS → Label → Save)
  - [ ] 6.1 Create `app/(profile)/add-address.tsx` — Screen that opens `GPSLocationPicker` first, then shows a label input screen after pin confirmation
  - [ ] 6.2 GPSLocationPicker `onDismiss` callback receives `{ lat, lng, neighborhoodId, displayNameAr }` instead of saving directly — make `GPSLocationPicker` accept an `onConfirm` prop for reuse
  - [ ] 6.3 After GPS confirmation, show single text field for label (المنزل / العمل / custom) with pre-filled placeholder suggestions (pill chips: "المنزل", "العمل")
  - [ ] 6.4 Call `saveCustomerAddress(idToken, { lat, lng, neighborhoodId, label, isDefault: false })` on save
  - [ ] 6.5 Invalidate `ADDRESS_KEYS.list` on successful save → `queryClient.invalidateQueries()`

- [ ] Task 7 (AC2): Create `AddressList` reusable component
  - [ ] 7.1 Create `components/AddressList.tsx` — renders address list using `useQuery(ADDRESS_KEYS.list, getCustomerAddresses)`
  - [ ] 7.2 Default address marked visually (blue check or "العنوان الافتراضي" badge)
  - [ ] 7.3 Each row: label (bold) + neighborhood name (secondary) + 📍 icon
  - [ ] 7.4 Swipe-left gesture to reveal red "حذف" button (react-native-gesture-handler Swipeable)
  - [ ] 7.5 Expose `onSelect?: (address: CustomerAddress) => void` prop for checkout reuse

- [ ] Task 8 (AC1, AC2): Create "Manage Addresses" profile screen
  - [ ] 8.1 Create `app/(profile)/addresses.tsx` — shows `AddressList` + "إضافة عنوان جديد" FAB
  - [ ] 8.2 Add link to this screen from home profile section or settings
  - [ ] 8.3 Create `app/(profile)/_layout.tsx` with Stack navigator if not exists

- [ ] Task 9 (AC3): Implement swipe-to-delete in `AddressList`
  - [ ] 9.1 On swipe-left reveal, show red "حذف" button
  - [ ] 9.2 On tap delete: show Alert.alert("حذف العنوان", "هل أنت متأكد؟", [إلغاء, حذف])
  - [ ] 9.3 On confirm: call `deleteCustomerAddress(idToken, addressId)` + invalidate `ADDRESS_KEYS.list`
  - [ ] 9.4 Show optimistic UI (remove from list) or loading indicator

- [ ] Task 10 (AC1): Refactor GPSLocationPicker for dual-mode
  - [ ] 10.1 Add optional `onConfirmLocation?: (data: { lat, lng, neighborhoodId, displayNameAr }) => void` prop
  - [ ] 10.2 If `onConfirmLocation` provided, call it instead of saving address internally
  - [ ] 10.3 Existing `gps-picker.tsx` usage unchanged (passes `onDismiss` only, saves internally as before)
  - [ ] 10.4 `add-address.tsx` passes `onConfirmLocation` to receive GPS data, then navigates to label entry

### Unit Tests

- [ ] Task 11: Backend + Mobile unit tests
  - [ ] 11.1 `customers.service.spec.ts` — test `getAddresses()` returns sorted by default first
  - [ ] 11.2 `customers.service.spec.ts` — test `deleteAddress()` success + ownership check + ADDRESS_NOT_FOUND
  - [ ] 11.3 `AddressList.test.tsx` — renders addresses, shows default badge, swipe-to-delete
  - [ ] 11.4 `add-address.test.tsx` — label suggestion pills, save triggers API call

## Dev Notes

### Architecture Compliance

- **Multi-tenancy**: `customer_addresses.neighborhood_id` already enforced NOT NULL in Prisma schema (Story 3.1)
- **State boundary**: Address list is server state → TanStack Query; active neighborhood → Zustand (Story 3.1 store unchanged)
- **API pattern**: All endpoints behind `CustomerGuard` (Firebase `role=customer` claim check)
- **Response wrapping**: All responses auto-wrapped by `TransformInterceptor` as `{ data: T }`
- **Validation**: DTOs use `class-validator` with `ValidationPipe({ whitelist: true, transform: true })`

### Source Tree — Files to Create/Modify

**Backend (create):**
- None needed — only add methods to existing module

**Backend (modify):**
- `backend/api/src/modules/customers/customers.controller.ts` — add `GET addresses` + `DELETE addresses/:addressId`
- `backend/api/src/modules/customers/customers.service.ts` — add `getAddresses()` + `deleteAddress()`

**API Client (modify):**
- `packages/api-client/src/index.ts` — add `getCustomerAddresses`, `deleteCustomerAddress`, `deleteAuthenticated` helper

**Shared Types (modify):**
- `packages/shared-types/src/customer.types.ts` — add `DeleteAddressResponse`

**Customer App (create):**
- `apps/customer/app/(profile)/_layout.tsx` — profile Stack layout
- `apps/customer/app/(profile)/addresses.tsx` — address management screen
- `apps/customer/app/(profile)/add-address.tsx` — add address flow (GPS + label)
- `apps/customer/components/AddressList.tsx` — reusable address list with swipe-to-delete

**Customer App (modify):**
- `apps/customer/constants/query-keys.ts` — add `ADDRESS_KEYS`
- `apps/customer/components/GPSLocationPicker.tsx` — add `onConfirmLocation` prop for dual-mode

### Dependencies Already Installed (from Story 3.1)
- `react-native-maps` 1.18.0 ✓
- `@tanstack/react-query` ^5.0.0 ✓
- `zustand` ^5.0.0 ✓
- `expo-location` ~18.0.0 ✓
- `@react-native-async-storage/async-storage` 2.1.2 ✓

### New Dependencies Required
- `react-native-gesture-handler` — for Swipeable swipe-to-delete (check if already installed via Expo)

### UX Requirements
- **Single-field-per-screen**: GPS pin → Label input (2 screens per UX-DR22)
- **One-tap reversible**: Adding address = 1 tap confirm
- **Two-tap irreversible**: Deleting address = swipe + confirm dialog
- **Label pills**: Show "المنزل", "العمل" as tap-to-fill chip suggestions on label screen
- **Default badge**: Default address shows "العنوان الافتراضي" tag in list
- **Arabic RTL**: All UI in Arabic, RTL layout
- **Fonts**: `Tajawal_400Regular`, `Tajawal_500Medium`, `Tajawal_700Bold`
- **Colors**: `lightColors` from `@hamama/ui` — primary (#C17D3C), background (#FDF6ED), textSecondary (#6B4C35), surface (#FFF3E0)
- **Touch targets**: Minimum 48dp per NFR-05.3

### Query Pattern for List + Delete

```typescript
// GET /api/v1/customers/me/addresses
const addresses = await prisma.customerAddress.findMany({
  where: { customerId: userId },
  orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
})

// DELETE /api/v1/customers/me/addresses/:addressId
const address = await prisma.customerAddress.findFirst({
  where: { id: addressId, customerId: userId },
})
if (!address) throw new NotFoundException('ADDRESS_NOT_FOUND')
await prisma.customerAddress.delete({ where: { id: addressId } })
```

### Previous Story (3.1) Intelligence
- `CustomerAddress` Prisma model already has all needed fields (id, customerId, neighborhoodId, lat, lng, label, isDefault, createdAt)
- `SaveAddressDto` already validates lat(-90,90), lng(-180,180), UUID neighborhoodId, optional label(maxLength 50), boolean isDefault
- `saveAddress()` already handles `isDefault=true` with transaction (clear previous + insert)
- `GPSLocationPicker` currently ALWAYS saves address internally — needs refactoring for reuse
- UNIQUE partial index on `(customer_id) WHERE is_default = true` already exists from migration
- uid == User.id (Firebase custom token minted with `createCustomToken(user.id, claims)` in auth.service.ts)

### References

- [Source: architecture.md — Customer Addresses Endpoints]
- [Source: architecture.md — Decision 3: Mobile State Management]
- [Source: ux-design-specification.md — Component Strategy: GPSLocationPicker]
- [Source: ux-design-specification.md — Confirmation Pattern (1-tap add, 2-tap delete)]
- [Source: ux-design-specification.md — Single-Field-Per-Screen Form Pattern]
- [Source: epics.md — Epic 3, Story 3.2]
- [Source: 3-1-gps-location-detection-and-neighborhood-assignment.md — Dev Notes, Dev Agent Record]

## Dev Agent Record

### Agent Model Used
<!-- Filled after implementation -->

### Completion Notes List
<!-- Filled after implementation -->

### File List
<!-- Filled after implementation -->
