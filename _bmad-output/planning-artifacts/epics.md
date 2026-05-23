---
stepsCompleted:
  - step-01-validate-prerequisites
  - step-02-design-epics
  - step-03-create-stories
  - step-04-final-validation
inputDocuments:
  - _bmad-output/planning-artifacts/prd.md
  - _bmad-output/planning-artifacts/architecture.md
  - _bmad-output/planning-artifacts/ux-design-specification.md
---

# mobil app حمامة - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for Hamama (حمامة), decomposing the requirements from the PRD, UX Design Specification, and Architecture Decision Document into implementable stories.

## Requirements Inventory

### Functional Requirements

**FR-01 — Authentication & Identity Management**

FR-01.1: The system shall allow new users to register using a mobile phone number with OTP verification (Vodafone / Etisalat / Orange / WE)
FR-01.2: The system shall allow returning users to log in via OTP (no password required)
FR-01.3: The system shall lock accounts after 5 consecutive failed OTP attempts for 15 minutes
FR-01.4: The system shall require drivers to upload a National ID photo and selfie for identity verification before activation
FR-01.5: The system shall require admin approval before a merchant account becomes active
FR-01.6: The system shall support session persistence — users remain logged in across app restarts unless they explicitly log out

**FR-02 — Location & Address Management**

FR-02.1: The system shall auto-detect customer location using device GPS on first launch and request permission explicitly
FR-02.2: The system shall allow customers to manually adjust their delivery pin on a map if GPS is inaccurate
FR-02.3: The system shall allow customers to save and name multiple addresses (Home, Work, Other)
FR-02.4: The system shall automatically select the nearest eligible merchant(s) based on the customer's saved/active delivery address
FR-02.5: The system shall provide a deep link to Google Maps / Apple Maps for driver navigation to pickup and dropoff points
FR-02.6: The system shall allow field agents to set the GPS coordinates for merchant storefronts during onboarding

**FR-03 — Product Discovery & Cart-First UX**

FR-03.1: The system shall allow customers to search for products by name across all active merchants within their delivery zone
FR-03.2: The system shall display category-based browsing (Grocery, Pharmacy, Produce, Dairy, Meals) as the primary discovery interface
FR-03.3: The system shall support multi-merchant carts — a single cart may contain items from up to 3 different merchants
FR-03.4: The system shall automatically assign a product to the nearest available merchant carrying that product — the customer does not manually choose the merchant
FR-03.5: The system shall display the source merchant name next to each item in the cart for transparency
FR-03.6: The system shall allow customers to adjust item quantity (+/-) or remove items from the cart before checkout
FR-03.7: The system shall display a running total (items + delivery fee) at all times in the cart view
FR-03.8: The system shall hide products that a merchant has marked as out-of-stock from customer search results
FR-03.9: The system shall display a "Reorder" shortcut for the customer's most recent order — tapping it pre-populates the cart with all previous items in one action

**FR-04 — Order Placement & Payment**

FR-04.1: The system shall support Cash on Delivery as a payment method
FR-04.2: The system shall support Vodafone Cash as a digital payment method
FR-04.3: The system shall support InstaPay as a digital payment method
FR-04.4: The system shall charge a single unified delivery fee per order regardless of the number of merchants in the cart
FR-04.5: The system shall send an order confirmation notification with estimated delivery time (ETA) immediately after order placement
FR-04.6: The system shall automatically apply a first-order coupon (free delivery or discount) for customers placing their first order
FR-04.7: The system shall allow customers to cancel an order before any merchant has accepted it, with no charge
FR-04.8: The system shall display a clear failed delivery policy at checkout and in order confirmation

**FR-05 — Order Fulfillment (Merchant Side)**

FR-05.1: The system shall deliver an audio alert + vibration for all new incoming orders — even when the merchant app is in the background
FR-05.2: The system shall allow merchants to accept or reject an incoming order within a 3-minute timeout window
FR-05.3: The system shall allow merchants to mark an order as "Ready for Pickup" once items are prepared
FR-05.4: The system shall display a list of all active orders with their current status on the merchant home screen
FR-05.5: The system shall queue incoming orders locally on the device if internet connectivity is lost, and sync automatically when connectivity is restored
FR-05.6: The system shall allow merchants to hide individual products (mark as out-of-stock) with a single tap
FR-05.7: The system shall support a simplified field-agent-assisted onboarding flow: field agent logs in as agent, registers merchant phone, sets GPS, adds initial product catalog

**FR-06 — Delivery & Driver Operations**

FR-06.1: The system shall assign a driver a multi-stop route (up to 3 merchant pickups per trip) based on proximity and order readiness
FR-06.2: The system shall display an optimized pickup and dropoff sequence to the driver
FR-06.3: The system shall require the driver to confirm pickup at each merchant stop (tap "Picked Up") before proceeding
FR-06.4: The system shall require the driver to take a photo confirmation at delivery dropoff
FR-06.5: The system shall allow drivers to request an instant cashout of their earned balance at any time
FR-06.6: The system shall transfer driver earnings via Vodafone Cash within 5 minutes of a cashout request
FR-06.7: The system shall display the driver's daily and weekly earnings summary, broken down by order
FR-06.8: The system shall assign a "Star Driver" badge to drivers who maintain a rating of 4.8+ across 50+ completed deliveries, and prioritize them in assignment
FR-06.9: The system shall display driver tier progression (Driver → Star Driver → VIP Driver) on their profile screen

**FR-07 — Order Tracking & Communication**

FR-07.1: The system shall send push notifications to the customer at every order status change: Confirmed → Merchant Accepted → Ready → Picked Up → Delivered
FR-07.2: The system shall display an active order status screen (text-based, no map) showing current step and ETA range
FR-07.3: The system shall display the assigned driver's name and photo to the customer after pickup
FR-07.4: The system shall prompt the customer to rate the delivery using an emoji reaction scale (😍 Excellent / 😊 Good / 😐 OK / 😤 Not Good) after order completion
FR-07.5: The system shall allow customers to optionally submit a text review in addition to the emoji rating
FR-07.6: The system shall support sending a delivery notification to a third-party phone number (remote orders — e.g., customer abroad sending to family)

**FR-08 — Trust, Safety & Referrals**

FR-08.1: The system shall display the merchant's cumulative rating to customers on all product and merchant listing pages
FR-08.2: The system shall display the driver's name, photo, and rating to the customer before the driver arrives
FR-08.3: The system shall allow customers to generate and share a personalized referral link
FR-08.4: The system shall automatically apply a referral discount to the new customer's first order when they sign up via a referral link
FR-08.5: The system shall display a personalized first-order delight message and attach a second-order coupon upon successful first delivery
FR-08.6: The system shall allow customers to mark their profile as "Senior" — orders from senior-flagged accounts shall be assigned only to drivers with a rating of 4.9+ and completed identity verification

**FR-09 — Merchant Subscription & Revenue Tracking**

FR-09.1: The system shall display each merchant's total order count and total earnings (per day / per week / per month) on the merchant dashboard
FR-09.2: The system shall display the merchant's current subscription tier (Free Trial / Starter / Growth / Premium) and renewal date
FR-09.3: The system shall allow admins to manually upgrade or downgrade merchant subscription tiers
FR-09.4: The system shall notify merchants 7 days before their free trial expires with upgrade options

**FR-10 — Platform Administration**

FR-10.1: The system shall provide admins with a real-time order monitoring dashboard showing all active orders, their status, and assigned drivers
FR-10.2: The system shall support admin approval/rejection of new merchant onboarding applications with a reason field
FR-10.3: The system shall allow admins to activate or deactivate any customer, merchant, or driver account instantly
FR-10.4: The system shall provide CSV export of orders, merchant earnings, and driver payouts for any selected date range
FR-10.5: The system shall allow admins to manually override driver payout amounts with an immutable audit log entry
FR-10.6: The system shall allow admins to assign field agents to specific geographic zones

### NonFunctional Requirements

**NFR-01 — Performance**

NFR-01.1: Core customer screens (home, cart, order confirmation) must load within 3 seconds on throttled 3G (1 Mbps)
NFR-01.2: Push notifications for order status changes must be delivered within 10 seconds of the triggering event
NFR-01.3: Merchant incoming order audio alert must trigger within 5 seconds of order placement
NFR-01.4: Product search results must return within 2 seconds for a catalog of up to 500 products per zone
NFR-01.5: Driver assignment must complete within 30 seconds of all merchant acceptances

**NFR-02 — Security**

NFR-02.1: All data in transit must be encrypted using TLS 1.2 or higher
NFR-02.2: All PII (name, phone, address, National ID scans) must be encrypted at rest using AES-256
NFR-02.3: National ID images and driver selfies must be stored in a private, access-controlled bucket with signed URLs only
NFR-02.4: Payment transactions must be processed exclusively through a CBE-licensed gateway — no card data stored on Hamama servers (PCI-DSS scope minimization)
NFR-02.5: OTP codes must expire within 5 minutes and be single-use
NFR-02.6: All admin actions must generate an immutable audit log entry
NFR-02.7: The system must comply with Egypt's Data Protection Law 151/2020: user data deletion within 72 hours of request; explicit informed consent at registration

**NFR-03 — Reliability & Availability**

NFR-03.1: The customer-facing ordering system must maintain 99.5% uptime during peak hours (6 AM–11 PM EET)
NFR-03.2: The merchant app must function offline for order queuing — minimum 2 hours offline with automatic sync on reconnect (Note: PRD says 30 min in FR-05.5; architecture says 30 min; this NFR says 2 hours — 2 hours is the NFR target)
NFR-03.3: The driver app must retain last-assigned route and order details in local storage if connectivity drops mid-delivery
NFR-03.4: The system must implement automatic retry for failed payment transactions — maximum 3 retries within 60 seconds before failing the order
NFR-03.5: Planned maintenance windows must not occur between 6 AM–11 PM EET; maintenance communicated at least 24 hours in advance

**NFR-04 — Scalability**

NFR-04.1: The backend must support 1,000 concurrent active orders without performance degradation (MVP launch benchmark)
NFR-04.2: The system architecture must support horizontal scaling to 10,000 concurrent orders without architectural redesign (Phase 2 readiness)
NFR-04.3: The product catalog must support up to 10,000 unique SKUs per zone without search degradation
NFR-04.4: The system must support 50 simultaneous active driver sessions per zone at MVP, with a clear path to 500 per zone

**NFR-05 — Usability & Localization**

NFR-05.1: The primary language of all three apps must be Arabic (Egyptian dialect) — all UI strings, notifications, and error messages default to ar-EG
NFR-05.2: The merchant app must be completable by a digital-literacy-limited user (age 40+, basic smartphone) — zero free-text entry in core flows
NFR-05.3: Minimum interactive tap target size: 48×48dp (Android) / 44×44pt (iOS)
NFR-05.4: All three apps must implement RTL (right-to-left) layout throughout
NFR-05.5: Apps must respect device-level accessibility text size settings — no fixed font sizes overriding system preferences
NFR-05.6: All interactive icons in the merchant app must be paired with Arabic text labels — no icon-only navigation
NFR-05.7: The system shall send merchants an automated weekly push notification summarizing their order count and earnings in a celebratory tone

**NFR-06 — Integration & Compatibility**

NFR-06.1: Customer and merchant apps must support Android 8.0 (API 26) and above
NFR-06.2: Customer and merchant apps must support iOS 14 and above
NFR-06.3: Vodafone Cash API integration must handle timeout gracefully — user-friendly error + retry within 3 seconds
NFR-06.4: InstaPay integration must validate transaction reference before confirming payment — no order confirmation on unverified transactions
NFR-06.5: SMS OTP must automatically failover to a secondary SMS provider if the primary fails within 10 seconds
NFR-06.6: Driver navigation deep-links must work on both Android and iOS, with a graceful fallback if no maps app is installed

### Additional Requirements

**From Architecture — Starter Template & Project Foundation:**
- Starter: Custom Turborepo monorepo initialized with `npx create-turbo@latest hamama-monorepo`; NestJS backend via `nest new backend/api --strict --package-manager pnpm`
- Package manager: pnpm workspaces (not npm or yarn)
- Monorepo orchestration: Turborepo with `turbo.json` pipeline configuration
- `packages/shared-types` must be built FIRST (all other packages depend on it); must contain `OrderStatus`, `Order`, `OrderItem`, `BaseSocketEvent`, merchant/driver/customer/payment types
- `neighborhood_id` must be added to EVERY database table from day 1 — retroactive addition is costly
- PostgreSQL schema: `orders` table + `order_status_history` audit table + `order_status` ENUM with CHECK constraints for valid state transitions
- Firebase Authentication for OTP + 4 NestJS role Guards (CustomerGuard, MerchantGuard, DriverGuard, AdminGuard) — Firebase token role claims, never custom DB flags
- Real-time: Socket.IO for order state events + driver location; REST for all CRUD — never mix responsibilities
- Mobile state: TanStack Query v5 for server state + Zustand for local/UI state; cart state in Zustand ONLY
- Merchant offline queue: sqflite (Flutter SQLite — NOT expo-sqlite); sync via REST on reconnect (never Socket.IO for sync); last-state-wins conflict resolution; max 2 hours queue age (NFR-03.2)
- BullMQ for async driver cashout jobs
- CI/CD: GitHub Actions → EAS Build for mobile (iOS + Android); Docker → SSH VPS for backend
- VPS stack: Nginx reverse proxy + SSL + NestJS (Docker) + PostgreSQL (Docker) + Redis (Docker)
- Monitoring: Sentry (errors) + PostHog (analytics + Session Replay) + UptimeRobot (uptime ping)
- API response pattern: always wrapped `{ data: T }` — never raw objects
- API error pattern: always structured `{ statusCode, message, code, timestamp }`
- All REST routes prefixed `/api/v1/`
- Paymob webhook endpoint: `POST /api/v1/payments/webhook` — IP whitelist enforced

**Implementation Sequence (must be followed in order):**
1. `packages/shared-types` — OrderStatus type first
2. PostgreSQL schema (orders + order_status_history + neighborhoods)
3. Firebase Auth + NestJS Guards
4. NestJS REST endpoints (core CRUD)
5. Socket.IO Gateway
6. React Query + Zustand in each mobile app
7. Expo Push Notifications + Merchant audio alerts
8. Paymob integration (sandbox → production)
9. EAS Build + GitHub Actions pipelines
10. Sentry + PostHog instrumentation

**Admin Dashboard MVP scope:** Only 3 pages — Order monitoring, Merchant approval, Driver management + payouts (Next.js 15 + Tailwind)

### UX Design Requirements

UX-DR1: Implement Hamama design token system — Primary: Terracotta Gold `#C17D3C`; Background: Warm Cream `#FDF6ED`; Secondary: Deep Olive `#5C6B3A`; Error: Warm Red `#C0392B`; Text: Warm Dark `#2C1810`; Surface: Light Amber `#FFF3E0` — via `ColorScheme.fromSeed(seedColor: Color(0xFFC17D3C))` using Material 3 tonal system
UX-DR2: Implement Tajawal Arabic font (Google Fonts) with Material 3 type scale — body minimum 16sp; dynamic type scaling enabled; Arabic-first layout throughout
UX-DR3: Implement 8px base grid spacing system across all apps (`spacing-xs: 4px`, `spacing-sm: 8px`, `spacing-md: 16px`, `spacing-lg: 24px`, `spacing-xl: 32px`, `spacing-xxl: 48px`)
UX-DR4: Build custom component `NeighborhoodHeader` — displays neighborhood name (displayLarge, bold) + active shop count + time-aware greeting; states: loaded / loading (skeleton) / offline (cached)
UX-DR5: Build custom component `ShopProductCard` — product photo + name + price (bold EGP) + source shop name + shop mini-photo + availability badge + Add button; variants: Grid (2-col) / List (search) / Compact (cart)
UX-DR6: Build custom component `MerchantAcceptButton` — full-width (min 80dp height), Arabic "قبول" label, pulsing animation on pending state, haptic on accept, 60s expiry state; paired with audio alert
UX-DR7: Build custom component `DriverRouteCard` — ordered stop list (all merchant pickups + customer dropoff) visible in one screen before starting; states: waiting/active/stop-completed/all-done
UX-DR8: Build custom component `OrderStatusTracker` — 4-step stepper (بيتحضر → اتشال → في الطريق → وصل); updates via polling every 30 seconds for MVP; includes driver info when dispatched
UX-DR9: Build custom component `MultiShopCartSummary` — grouped by merchant (shop photo + name as section header); merchant subtotals; unified delivery fee always visible upfront (never hidden)
UX-DR10: Build custom component `GPSLocationPicker` — Google Maps embedded; auto-detects on app open; one-tap confirmation; manual pin adjustment; Plus Code fallback; offline fallback (last known)
UX-DR11: Build custom component `EmojiRatingWidget` — 5 emoji options (😠😕😐😊😍); selected emoji scales up with animation; haptic per selection; maps to 1–5 internally
UX-DR12: Build custom component `DelightMoment` — Lottie animation (warm confetti + حمامة bird); personalized message "مبروك يا [name]!"; surprise coupon reveal; share button; fires exactly once per user account lifetime
UX-DR13: Build custom component `DriverEarningsSummary` — today's trips + earnings (large display); progress bar toward daily goal; weekly summary; instant cashout button; goal-reached celebration micro-animation
UX-DR14: Build custom component `OfflineStateBanner` — sticky top banner; shows queue count; pulsing reconnecting state; hidden when online
UX-DR15: Build custom component `EmptyStateScreen` — warm illustration; neighborhood-specific message; CTA (invite merchants / join waitlist); variants: no shops / no results / no history
UX-DR16: Build service component `NotificationPayloadHandler` — handles FCM notification payload; renders inline action buttons on Android lock screen; routes Accept action to order service; bypasses phone silent mode
UX-DR17: Implement dual entry point home screen (Balanced + Personalized): personal greeting (time-aware + name) → neighborhood header → search bar → category chips → "الأكتر طلباً في حيك" suggestions
UX-DR18: Implement tablet responsive layouts — Customer App: 2→3 col product grid + persistent side cart panel + NavigationRail; Merchant App: master-detail layout (order list left / detail right); merchant tablet support is MVP (not post-MVP)
UX-DR19: Implement in-app accessibility settings screen with font size control (صغير/متوسط/كبير/كبير جداً), high contrast mode toggle, and merchant alert modality selector (صوت/اهتزاز/كلاهما)
UX-DR20: Implement high contrast color mode — all WCAG AA; high contrast achieves 7:1 ratio (WCAG AAA); TalkBack Arabic semantic labels on all interactive components
UX-DR21: Implement skeleton screen loading pattern (not spinners) for all list/grid content; spinners only for point-action button loading states
UX-DR22: Implement single-field-per-screen form pattern: onboarding (3 screens: phone → OTP+GPS → done); checkout (3 screens: location → payment → confirm); merchant setup (3 screens: name → category → photo)
UX-DR23: Auto dark mode after sunset — Material 3 tonal system auto-generates dark variant from seed color

### FR Coverage Map

FR-01.1: Epic 2 — OTP registration for all user types
FR-01.2: Epic 2 — OTP login (no password)
FR-01.3: Epic 2 — Account lockout after 5 failed OTP attempts
FR-01.4: Epic 2 — Driver National ID + selfie verification
FR-01.5: Epic 2 — Admin approval before merchant activation
FR-01.6: Epic 2 — Session persistence across app restarts
FR-02.1: Epic 3 — GPS auto-detect customer location on first launch
FR-02.2: Epic 3 — Manual delivery pin adjustment on map
FR-02.3: Epic 3 — Save and name multiple addresses
FR-02.4: Epic 3 — Auto-select nearest merchant based on delivery address
FR-02.5: Epic 6 — Deep link to Google/Apple Maps for driver navigation
FR-02.6: Epic 5 — Field agent sets GPS coordinates for merchant storefront
FR-03.1: Epic 3 — Product name search across all active merchants
FR-03.2: Epic 3 — Category-based browsing (Grocery, Pharmacy, Produce, Dairy, Meals)
FR-03.3: Epic 3 — Multi-merchant cart (up to 3 merchants)
FR-03.4: Epic 3 — Auto-assign product to nearest available merchant
FR-03.5: Epic 3 — Display source merchant name on every cart item
FR-03.6: Epic 3 — Adjust item quantity or remove items before checkout
FR-03.7: Epic 3 — Running total (items + delivery fee) always visible in cart
FR-03.8: Epic 3 — Hide out-of-stock products from customer search results
FR-03.9: Epic 3 — Reorder shortcut pre-populates cart from last order
FR-04.1: Epic 4 — Cash on delivery payment
FR-04.2: Epic 4 — Vodafone Cash payment
FR-04.3: Epic 4 — InstaPay payment
FR-04.4: Epic 4 — Single unified delivery fee per order
FR-04.5: Epic 4 — Order confirmation notification with ETA
FR-04.6: Epic 4 — Auto-apply first-order coupon
FR-04.7: Epic 4 — Cancel order before merchant acceptance (no charge)
FR-04.8: Epic 4 — Display failed delivery policy at checkout
FR-05.1: Epic 5 — Audio alert + vibration for incoming orders (background-safe)
FR-05.2: Epic 5 — Accept or reject order within 3-minute timeout
FR-05.3: Epic 5 — Mark order as "Ready for Pickup"
FR-05.4: Epic 5 — Display all active orders with status on merchant home
FR-05.5: Epic 5 — Queue orders locally offline; auto-sync on reconnect
FR-05.6: Epic 5 — One-tap hide product (out-of-stock)
FR-05.7: Epic 5 — Field-agent-assisted merchant onboarding flow
FR-06.1: Epic 6 — Assign driver multi-stop route (up to 3 merchant pickups)
FR-06.2: Epic 6 — Display optimized pickup and dropoff sequence
FR-06.3: Epic 6 — Driver confirms pickup at each merchant stop
FR-06.4: Epic 6 — Driver takes delivery confirmation photo
FR-06.5: Epic 6 — Driver requests instant cashout at any time
FR-06.6: Epic 6 — Transfer driver earnings via Vodafone Cash within 5 minutes
FR-06.7: Epic 6 — Daily and weekly driver earnings summary
FR-06.8: Epic 6 — Star Driver badge (4.8+ rating, 50+ deliveries, priority assignment)
FR-06.9: Epic 6 — Driver tier progression display (Driver → Star → VIP)
FR-07.1: Epic 4 — Push notifications at every order status change
FR-07.2: Epic 4 — Active order status screen with text-based steps and ETA range
FR-07.3: Epic 7 — Display driver name and photo to customer after pickup
FR-07.4: Epic 7 — Emoji rating prompt after order completion
FR-07.5: Epic 7 — Optional text review submission
FR-07.6: Epic 7 — Delivery notification to third-party phone number (remote orders)
FR-08.1: Epic 7 — Merchant cumulative rating visible on all product/listing pages
FR-08.2: Epic 7 — Driver name, photo, and rating shown before arrival
FR-08.3: Epic 7 — Customer generates and shares personalized referral link
FR-08.4: Epic 7 — Auto-apply referral discount on first order via referral link
FR-08.5: Epic 7 — First-order delight message + second-order coupon on first delivery
FR-08.6: Epic 7 — Senior profile flag → orders assigned to 4.9+ verified drivers only
FR-09.1: Epic 8 — Merchant earnings dashboard (daily / weekly / monthly)
FR-09.2: Epic 8 — Display subscription tier and renewal date
FR-09.3: Epic 8 — Admin manually upgrades/downgrades merchant subscription tier
FR-09.4: Epic 8 — 7-day trial expiry notification with upgrade options
FR-10.1: Epic 9 — Real-time order monitoring dashboard for admins
FR-10.2: Epic 9 — Admin approval/rejection of merchant onboarding applications
FR-10.3: Epic 9 — Admin activates or deactivates any account instantly
FR-10.4: Epic 9 — CSV export of orders, earnings, payouts for date range
FR-10.5: Epic 9 — Admin manual payout override with immutable audit log
FR-10.6: Epic 9 — Admin assigns field agents to geographic zones

### Post-MVP Coverage Map

Phase 2 Growth Features: Epic 11 - Hamama Plus, scheduled and recurring orders, group carts, loyalty points, and merchant flash deals.
Phase 3 AI Recommendations: Epic 12 - Personalized product and reorder suggestions using order history and neighborhood availability.
Phase 3 Voice Ordering: Epic 12 - Arabic voice-to-cart ordering with explicit user confirmation before cart changes.
Phase 3 Recipe-to-Cart: Epic 12 - Recipe ingredient bundles that map to available neighborhood products.
Phase 3 B2B Corporate Catering: Epic 12 - Company accounts, office ordering, and catering-friendly bulk checkout.
Phase 3 Hamama Pay: Epic 12 - Customer wallet ledger, top-up, checkout, refunds, and financial controls.
Phase 3 Dark Store Pilots: Epic 12 - Hamama-operated micro-fulfillment locations for fastest categories.
Phase 3 Multi-City Expansion: Epic 12 - City-level launch controls and operations reporting beyond the initial neighborhoods.

## Epic List

### Epic 1: Foundation — Monorepo, Infrastructure & Design System
The development team has a fully operational Turborepo monorepo with shared TypeScript types, PostgreSQL schema, Firebase Auth guards, CI/CD pipelines, monitoring, and Hamama design tokens — enabling all subsequent epics to build on a consistent, tested foundation.
**FRs covered:** Architecture requirements (shared-types, DB schema, Guards, CI/CD, monitoring)
**UX covered:** UX-DR1, UX-DR2, UX-DR3, UX-DR21
**NFRs:** NFR-02.1, NFR-02.2, NFR-04.1, NFR-04.2

### Epic 2: Authentication & Identity — All User Types
Customers, merchants, and drivers can register and log in via OTP phone verification. Drivers complete identity verification. Merchants await admin approval before activation. All users stay logged in across app restarts.
**FRs covered:** FR-01.1, FR-01.2, FR-01.3, FR-01.4, FR-01.5, FR-01.6
**UX covered:** UX-DR22 (single-field onboarding forms)
**NFRs:** NFR-02.5, NFR-06.1, NFR-06.2, NFR-06.5

### Epic 3: Customer Product Discovery & Cart-First UX
Customers search for products (not shops), browse by category, auto-detect their location, and build a multi-merchant cart with the source shop always visible — without ever manually choosing which shop fulfills each item.
**FRs covered:** FR-02.1, FR-02.2, FR-02.3, FR-02.4, FR-03.1, FR-03.2, FR-03.3, FR-03.4, FR-03.5, FR-03.6, FR-03.7, FR-03.8, FR-03.9
**UX covered:** UX-DR4, UX-DR5, UX-DR9, UX-DR10, UX-DR17
**NFRs:** NFR-01.4, NFR-05.1, NFR-05.2, NFR-05.3, NFR-05.4

### Epic 4: Order Placement, Payment & Real-Time Tracking
Customers complete checkout with cash, Vodafone Cash, or InstaPay — paying a single unified delivery fee — and track their order in real time through text-based status steps with ETA range.
**FRs covered:** FR-04.1, FR-04.2, FR-04.3, FR-04.4, FR-04.5, FR-04.6, FR-04.7, FR-04.8, FR-07.1, FR-07.2
**UX covered:** UX-DR8 (OrderStatusTracker)
**NFRs:** NFR-01.1, NFR-01.2, NFR-02.4, NFR-03.4, NFR-06.3, NFR-06.4

### Epic 5: Merchant Order Fulfillment & Offline Resilience
Merchants receive unavoidable audio alerts for incoming orders (even offline), accept with one tap, mark orders ready, and manage inventory — all through a two-button interface requiring zero digital literacy, with orders queued locally during connectivity loss.
**FRs covered:** FR-02.6, FR-05.1, FR-05.2, FR-05.3, FR-05.4, FR-05.5, FR-05.6, FR-05.7
**UX covered:** UX-DR6, UX-DR14, UX-DR16
**NFRs:** NFR-01.3, NFR-03.2, NFR-05.2, NFR-05.6

### Epic 6: Driver Delivery Operations & Instant Cashout
Drivers see their complete multi-stop route before starting, confirm pickup at each merchant, take a delivery photo, and receive their earnings via Vodafone Cash within 5 minutes — with tier progression from Driver to Star Driver to VIP.
**FRs covered:** FR-02.5, FR-06.1, FR-06.2, FR-06.3, FR-06.4, FR-06.5, FR-06.6, FR-06.7, FR-06.8, FR-06.9
**UX covered:** UX-DR7, UX-DR13
**NFRs:** NFR-01.5, NFR-03.3, NFR-06.6

### Epic 7: Trust, Ratings, Referrals & First-Order Delight
Customers see the driver's name, photo, and rating before arrival; rate with emoji; share referral links; and receive a personalized delight moment with a coupon on their first order. Senior-flagged customers get only top-rated verified drivers.
**FRs covered:** FR-07.3, FR-07.4, FR-07.5, FR-07.6, FR-08.1, FR-08.2, FR-08.3, FR-08.4, FR-08.5, FR-08.6
**UX covered:** UX-DR11, UX-DR12
**NFRs:** NFR-02.3

### Epic 8: Merchant Business Tools & Subscription Management
Merchants view their daily, weekly, and monthly earnings and order counts, track their subscription tier and renewal date, receive celebratory weekly summaries, and get 7-day trial expiry alerts.
**FRs covered:** FR-09.1, FR-09.2, FR-09.3, FR-09.4
**NFRs:** NFR-05.7

### Epic 9: Platform Administration Dashboard
Operations admins monitor all active orders in real time, approve merchant and driver onboarding, manage account status, export reports, override payouts with audit logs, and assign field agents to zones.
**FRs covered:** FR-10.1, FR-10.2, FR-10.3, FR-10.4, FR-10.5, FR-10.6
**NFRs:** NFR-02.6, NFR-03.1, NFR-03.5

### Epic 10: Accessibility, Responsive Layouts & UX Polish
All apps work on tablets with adaptive layouts, auto dark mode activates after sunset, in-app accessibility settings control font size and contrast, TalkBack Arabic is fully supported, and empty states communicate promise and warmth.
**FRs covered:** (NFR-driven)
**UX covered:** UX-DR15, UX-DR18, UX-DR19, UX-DR20, UX-DR23
**NFRs:** NFR-05.1, NFR-05.3, NFR-05.4, NFR-05.5, NFR-05.6

### Epic 11: Customer Engagement, Retention & Phase-2 Growth Features
Customers and merchants gain retention and growth loops: Hamama Plus, scheduled and recurring orders, shared group carts, loyalty points, and time-limited merchant flash deals.
**Post-MVP covered:** Phase 2 Growth Features
**NFRs:** NFR-02.1, NFR-02.2, NFR-03.1, NFR-04.1

### Epic 12: Phase-3 Expansion & Advanced Platform Capabilities
Customers, operations teams, and business buyers gain advanced expansion capabilities: AI recommendations, Arabic voice ordering, recipe-to-cart, corporate catering, Hamama Pay, dark-store pilots, and multi-city rollout controls.
**Post-MVP covered:** Phase 3 Expansion Features
**NFRs:** NFR-01.1, NFR-02.1, NFR-02.2, NFR-02.4, NFR-03.1, NFR-04.2, NFR-05.1, NFR-05.4

### Epic 13: Phase-4 Platform Maturity, Driver Transparency & Merchant Intelligence
Live driver GPS tracking, merchant analytics, Meeza/saved card payments, notification preferences, and admin BI dashboards complete the platform maturity arc.
**Post-MVP covered:** Deferred Phase-2 features + 2027+ vision items
**NFRs:** NFR-01.1, NFR-02.4, NFR-02.6, NFR-03.1, NFR-04.2, NFR-05.1

### Epic 14: Phase-5 Monetization, Engagement & Live Commerce
International card payments for the diaspora use case, driver earnings gamification with daily/weekly challenges, and live kitchen streaming close the last three open items from the original PRD backlog.
**Post-MVP covered:** Phase-2 deferred (international payments, driver gamification) + Vision 2027+ (live kitchen streaming)
**NFRs:** NFR-02.2, NFR-02.4, NFR-05.1, NFR-05.4

---

## Epic 1: Foundation — Monorepo, Infrastructure & Design System

The development team has a fully operational Turborepo monorepo with shared TypeScript types, PostgreSQL schema, Firebase Auth guards, CI/CD pipelines, monitoring, and Hamama design tokens — enabling all subsequent epics to build on a consistent, tested foundation.

### Story 1.1: Turborepo Monorepo & Shared Types Foundation

As a developer,
I want a fully configured Turborepo pnpm monorepo with shared TypeScript types and shared packages,
So that all apps and the backend share a single source of truth for domain types — eliminating integration bugs from day one.

**Acceptance Criteria:**

**Given** a clean working directory
**When** the developer runs `npx create-turbo@latest hamama-monorepo` and follows the setup
**Then** the monorepo structure exists with `apps/customer`, `apps/merchant`, `apps/driver`, `apps/admin`, `backend/api`, `packages/shared-types`, `packages/api-client`, `packages/ui`, `packages/config`
**And** `turbo dev`, `turbo build`, and `turbo lint` run without errors

**Given** the `packages/shared-types` package
**When** a developer imports from `@hamama/shared-types`
**Then** `OrderStatus` enum includes all 7 states: `pending | accepted | preparing | ready | picked_up | delivered | cancelled`
**And** `Order` interface includes `id`, `status`, `customerId`, `merchantIds[]`, `driverId?`, `neighborhoodId`, `items[]`, `totalAmount`, `paymentMethod`
**And** `BaseSocketEvent` interface includes `eventId`, `timestamp` (ISO 8601), `neighborhoodId`
**And** TypeScript strict mode is enabled on all packages

**Given** the shared packages configuration
**When** any `apps/*` or `backend/api` imports shared types
**Then** TypeScript resolves `@hamama/shared-types` correctly via pnpm workspace protocol
**And** `packages/config/tsconfig/base.json` is extended by all packages with strict settings
**And** ESLint + Prettier configs are shared via `packages/config/eslint-config`

### Story 1.2: PostgreSQL Database Schema with Multi-Tenancy

As a developer,
I want a complete PostgreSQL + PostGIS database schema with multi-tenancy built in from day one,
So that all data is isolated by neighborhood and the schema can support multi-neighborhood expansion without architectural changes.

**Acceptance Criteria:**

**Given** a running PostgreSQL instance (Docker)
**When** the migration scripts are run
**Then** `neighborhoods` table exists with `id UUID PK`, `name`, `launch_status`, `created_at`
**And** `orders` table exists with `id UUID PK`, `status order_status NOT NULL DEFAULT 'pending'`, `customer_id UUID NOT NULL`, `driver_id UUID`, `neighborhood_id UUID NOT NULL`, `payment_method VARCHAR(20)`, `total_amount DECIMAL(10,2)`, `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ`
**And** `order_status_history` table exists with `id UUID PK`, `order_id UUID REFERENCES orders(id)`, `from_status order_status`, `to_status order_status NOT NULL`, `changed_by UUID NOT NULL`, `changed_at TIMESTAMPTZ`
**And** `users` table exists with `id UUID PK`, `phone VARCHAR(15) UNIQUE NOT NULL`, `role VARCHAR(20) NOT NULL`, `neighborhood_id UUID NOT NULL`, `created_at TIMESTAMPTZ`
**And** `merchants` table exists with `id UUID PK`, `user_id UUID REFERENCES users(id)`, `name VARCHAR(255)`, `gps_location GEOMETRY(POINT, 4326)`, `is_active BOOLEAN DEFAULT false`, `neighborhood_id UUID NOT NULL`
**And** `drivers` table exists with `id UUID PK`, `user_id UUID REFERENCES users(id)`, `national_id_url TEXT`, `selfie_url TEXT`, `is_verified BOOLEAN DEFAULT false`, `neighborhood_id UUID NOT NULL`

**Given** the database schema
**When** any query is executed
**Then** every table has `neighborhood_id UUID NOT NULL` enforced — no exceptions
**And** `idx_orders_neighborhood_id`, `idx_orders_status`, `idx_merchants_neighborhood_id` indexes exist
**And** UUID primary keys are used on all tables (no integer auto-increment)
**And** a PostgreSQL CHECK constraint prevents invalid `order_status` transitions

**Given** the product catalog grows over time
**When** queries run against the catalog
**Then** `idx_products_neighborhood_id`, `idx_products_category`, `idx_products_is_available` GIN/B-tree indexes support catalog queries up to 10,000 unique SKUs per zone without degradation (NFR-04.3)

**Given** the Prisma ORM setup in `backend/api`
**When** `npx prisma generate` runs
**Then** TypeScript Prisma client is generated with full type safety
**And** `npx prisma migrate dev` applies all migrations cleanly
**And** a seed script populates one test neighborhood and one test merchant for development

### Story 1.3: Firebase Auth Integration & Role Guards

As a developer,
I want Firebase Authentication integrated with NestJS and 4 role-based guards,
So that every API endpoint is protected by verified Firebase token role claims — preventing unauthorized access from day one.

**Acceptance Criteria:**

**Given** a Firebase project with Authentication enabled
**When** a request arrives at any protected NestJS endpoint
**Then** the Firebase token is verified via the Firebase Admin SDK
**And** the user's role claim (`customer`, `merchant`, `driver`, `admin`) is extracted from the token
**And** requests with invalid or expired tokens receive HTTP 401 with `{ statusCode: 401, message: "Unauthorized", code: "INVALID_TOKEN", timestamp: "..." }`

**Given** the 4 role guards in `backend/api/src/common/guards/`
**When** `@UseGuards(CustomerGuard)` is applied to a controller
**Then** only requests with `role: 'customer'` in their Firebase token claims are accepted
**And** `MerchantGuard`, `DriverGuard`, and `AdminGuard` each enforce their respective roles
**And** guards are applied at the controller level only — never at the method level

**Given** the `transform.interceptor.ts` and `http-exception.filter.ts`
**When** any API endpoint returns data
**Then** all success responses are wrapped as `{ data: T }` — never raw objects
**And** all error responses return `{ statusCode, message, code, timestamp }` structured format
**And** all date/time values in responses are ISO 8601 format

**Given** the `current-user.decorator.ts`
**When** used inside a controller method
**Then** it extracts the authenticated user's `id`, `role`, and `neighborhoodId` from the validated token
**And** `neighborhoodId` is available on every request context for multi-tenancy filtering

### Story 1.4: CI/CD Pipelines & VPS Infrastructure

As a developer,
I want automated CI/CD pipelines for mobile (EAS Build) and backend (Docker + VPS) deployments,
So that every git push triggers automated testing, building, and deployment with zero manual steps.

**Acceptance Criteria:**

**Given** a push to the `main` branch in GitHub
**When** the backend CI/CD pipeline runs
**Then** the NestJS app builds inside a Docker container with zero errors
**And** the Docker image is deployed to VPS via SSH with `docker compose up -d`
**And** `nginx.conf` serves the NestJS API via HTTPS with SSL via Certbot on the VPS

**Given** a push to `main`
**When** the mobile CI/CD pipeline runs
**Then** EAS Build is triggered for iOS and Android for all 3 mobile apps
**And** builds complete without errors and artifacts are available in EAS dashboard

**Given** environment configuration
**When** the app runs in any environment
**Then** `.env.development`, `.env.staging`, `.env.production` provide correct environment-specific values
**And** Paymob sandbox keys are never present in `.env.production`
**And** all secrets are stored in GitHub Actions Secrets — never committed to code
**And** `.gitignore` excludes all `.env*` files except `.env.example`

**Given** the VPS Docker stack
**When** `docker compose up -d` is run
**Then** 3 containers are running: NestJS API, PostgreSQL, Redis
**And** `GET /api/v1/health` returns HTTP 200 within 30 seconds of startup

### Story 1.5: Monitoring & Error Tracking Setup

As a developer,
I want Sentry, PostHog, and UptimeRobot configured across all apps and the backend,
So that crashes, user behavior issues, and backend downtime are detected before users report them.

**Acceptance Criteria:**

**Given** Sentry configured in `backend/api` and all 3 mobile apps
**When** an unhandled exception or API error occurs
**Then** the error is captured by Sentry with full stack trace, user context, and `neighborhoodId`
**And** the NestJS `http-exception.filter.ts` sends all HTTP 5xx errors to Sentry automatically
**And** a Slack/email alert is triggered for new Sentry issues

**Given** PostHog SDK installed in all 3 mobile apps
**When** a user completes a key action (order placed, merchant accepted, driver cashout)
**Then** a PostHog event is captured with user role, `neighborhoodId`, and event properties
**And** Session Replay is enabled for the customer app for UX debugging on low-end devices

**Given** UptimeRobot configured to ping `GET /api/v1/health` every 5 minutes
**When** the backend is unreachable for over 5 minutes during 6AM–11PM EET
**Then** an SMS and email alert is sent to the ops team within 5 minutes of downtime detection

### Story 1.6: Hamama Design System & AppTheme

As a developer,
I want a complete Hamama design token system implemented in the shared UI package,
So that every screen in all 3 apps uses consistent colors, typography, and spacing without hardcoding any values.

**Acceptance Criteria:**

**Given** the `packages/ui` shared package
**When** any app imports `AppTheme` from `@hamama/ui`
**Then** `ColorScheme.fromSeed(seedColor: Color(0xFFC17D3C))` is configured for light mode
**And** dark mode variant is auto-generated by Material 3 tonal system
**And** Tajawal font (Google Fonts Arabic) is configured as primary typeface with correct weight mapping (Regular 400, SemiBold 600, Bold 700)

**Given** design tokens
**When** a developer uses spacing
**Then** 8 named spacing constants exist: `spacingXs: 4`, `spacingSm: 8`, `spacingMd: 16`, `spacingLg: 24`, `spacingXl: 32`, `spacingXxl: 48`
**And** no hardcoded color hex values appear in any screen file — all reference theme tokens

**Given** RTL configuration
**When** any app launches
**Then** Flutter's native RTL detection is used — `Directionality.ltr` is NOT set globally
**And** Arabic text renders correctly right-to-left in all list, grid, and form layouts

**Given** skeleton loading pattern
**When** any list or grid content is loading
**Then** a skeleton placeholder with animated shimmer is shown — not a `CircularProgressIndicator`
**And** `CircularProgressIndicator` is used ONLY for button/point-action loading states

**Given** accessibility baseline
**When** the app renders on any device
**Then** all interactive elements have a minimum touch target of 48×48dp
**And** all text-on-background color combinations meet WCAG AA contrast ratio (4.5:1 minimum)
**And** all body text is minimum 16sp — no fixed font sizes override system text scale preferences
**And** the `lottie_flutter` package (^2.0.0) is listed in `packages/ui/pubspec.yaml` and the `DelightMoment` Lottie animation asset (≤150KB JSON) is stored in `packages/ui/assets/animations/delight_moment.json`

**UX-DRs Covered:** UX-DR1, UX-DR2, UX-DR3, UX-DR21
**NFRs Covered:** NFR-02.1, NFR-02.2

---

## Epic 2: Authentication & Identity — All User Types

Customers, merchants, and drivers can register and log in via OTP phone verification. Drivers complete identity verification. Merchants await admin approval before activation. All users stay logged in across app restarts.

### Story 2.1: OTP Phone Registration — Customer, Merchant & Driver

As a new user (customer, merchant, or driver),
I want to register on Hamama using only my Egyptian phone number with OTP verification,
So that I have a secure account without needing to remember a password, and my identity is tied to my real phone number.

**Acceptance Criteria:**

**Given** a user opens the app for the first time
**When** they enter their Egyptian mobile number (Vodafone / Etisalat / Orange / WE) on the registration screen
**Then** an OTP SMS is sent to that number within 10 seconds
**And** the OTP is 6 digits, expires in 5 minutes, and is valid for single use only
**And** the registration follows the single-field-per-screen pattern (phone number on one screen, OTP on the next)

**Given** the user receives the OTP
**When** they enter the correct 6-digit code
**Then** their account is created with `role` assigned based on which app they are using (customer/merchant/driver)
**And** `neighborhood_id` is provisioned based on GPS-detected location or default launch neighborhood if GPS unavailable
**And** a Firebase session token is issued and persisted locally for 30-day session validity
**And** the user is navigated to the Home screen for their app

**Given** a user enters an incorrect OTP
**When** they fail 5 consecutive times
**Then** the account is locked for 15 minutes
**And** a clear Arabic message explains the lockout: "تم حظر الدخول لمدة 15 دقيقة — حاول مرة أخرى بعدين"

**Given** the SMS OTP service
**When** the primary SMS provider fails to deliver within 10 seconds
**Then** the system automatically retries via the secondary SMS provider with no interruption to the user

### Story 2.2: OTP Login — Returning Users (All Types)

As a returning user (customer, merchant, or driver),
I want to log back in to Hamama using only my phone number and OTP,
So that I can access my account quickly without managing passwords.

**Acceptance Criteria:**

**Given** a returning user whose 30-day session has expired
**When** they open the app and enter their registered phone number
**Then** an OTP SMS is sent within 10 seconds
**And** upon entering the correct OTP, they are logged back in with their previous neighborhood, role, and profile restored

**Given** a returning user whose 30-day session is still valid
**When** they open the app
**Then** they are taken directly to the Home screen without re-entering their phone number or OTP
**And** the session remains valid across app restarts and device reboots

**Given** a user who enters a phone number not registered in the system
**When** they request an OTP
**Then** the system returns a clear Arabic message: "الرقم ده مش مسجل — سجّل كمستخدم جديد"

### Story 2.3: Driver Identity Verification Upload

As a driver applicant,
I want to upload my National ID photo and a selfie during registration,
So that Hamama can verify my identity before I am activated and allowed to accept delivery orders.

**Acceptance Criteria:**

**Given** a driver who has completed OTP registration
**When** they reach the identity verification step
**Then** they are prompted to photograph the front of their National ID using the device camera
**And** then prompted to take a live selfie (camera switches to front-facing)
**And** both images are uploaded to a private, access-controlled cloud storage bucket — not publicly accessible
**And** only signed URLs with a 1-hour expiry are used to access uploaded documents

**Given** both images are uploaded successfully
**When** the driver completes the verification step
**Then** their account `is_verified` is set to `false` pending admin review
**And** they see a waiting screen: "شكراً! بنراجع بياناتك — هنبعتلك إشعار لما حساب السائق يتفعّل"
**And** they cannot accept orders until admin sets `is_verified: true`

**Given** uploaded driver documents
**When** any system or admin accesses the files
**Then** images are only retrievable via time-limited signed URLs — direct bucket access returns 403

### Story 2.4: Merchant Activation via Admin Approval

As a merchant applicant,
I want my shop account to be activated only after admin approval,
So that Hamama maintains quality control over which shops appear on the platform.

**Acceptance Criteria:**

**Given** a merchant who has completed OTP registration (typically via field agent)
**When** their registration is submitted
**Then** their account `is_active` is set to `false` by default
**And** the merchant sees: "تم تسجيل المحل — بننتظر موافقة الإدارة"
**And** the pending application appears in the Admin Dashboard approval queue

**Given** an admin reviews the merchant application
**When** they tap Approve with an optional internal note
**Then** `is_active` is set to `true`
**And** the merchant receives a push notification: "مبروك! محلك اتفعّل على حمامة — ابدأ تستقبل أوردرات!"
**And** the merchant can now log in and access the full merchant interface

**Given** an admin rejects a merchant application
**When** they tap Reject with a required reason field
**Then** the merchant receives a notification explaining the rejection reason
**And** the rejection is stored in an immutable audit log entry with admin ID and timestamp

### Story 2.5: Session Persistence & Logout

As a logged-in user (any role),
I want to remain logged in across app restarts without re-entering my OTP,
So that I can open the app and immediately start using it without friction.

**Acceptance Criteria:**

**Given** a user who has successfully logged in
**When** they close and reopen the app within their 30-day session
**Then** they are taken directly to the Home screen for their role — no OTP prompt
**And** their role, neighborhood, and profile data are restored from the persisted session

**Given** a user who explicitly taps "تسجيل الخروج" in their profile screen
**When** they confirm the logout (two-tap: button + dialog confirmation)
**Then** the local Firebase session token is cleared
**And** on next app open they see the registration/login screen
**And** no personal data remains in local storage after logout

**Given** a session token that has reached 30 days
**When** the user opens the app
**Then** they are prompted to re-authenticate via OTP
**And** after successful re-authentication, a new 30-day session begins

---

### Story 2.6: Privacy Consent & Data Deletion (NFR-02.7)

As a new user registering on Hamama,
I want to give explicit informed consent for my data collection and have the right to request deletion,
So that Hamama complies with Egypt's Data Protection Law No. 151/2020.

**Acceptance Criteria:**

**Given** a user completing OTP registration for the first time
**When** they reach the final onboarding step
**Then** a consent screen is shown in Arabic displaying: what data is collected (phone, GPS, payment method, order history), how it is used, and a link to the full Arabic privacy policy
**And** the user must tap "أوافق وأكمل التسجيل" (explicit affirmative consent) — no pre-ticked checkboxes
**And** consent timestamp and version are recorded server-side linked to the user's account

**Given** a user who wants to delete their data
**When** they navigate to Profile → إعدادات → حذف الحساب
**Then** a two-step confirmation appears: "هتتحذف كل بياناتك خلال 72 ساعة — مش ممكن ترجع تاني"
**And** upon confirmation, a `data_deletion_request` record is created with timestamp and user ID
**And** all PII (name, phone, address, order history, GPS history) is deleted within 72 hours
**And** the user's Firebase auth account is revoked immediately
**And** admin receives a notification of the deletion request in the admin dashboard

**Given** a data deletion request
**When** 72 hours have passed
**Then** a BullMQ scheduled job confirms deletion completion and logs to the audit trail

**FRs Covered:** (NFR-driven — no direct FR)
**NFRs Covered:** NFR-02.7

---

## Epic 3: Customer Product Discovery & Cart-First UX

Customers search for products (not shops), browse by category, auto-detect their location, and build a multi-merchant cart with the source shop always visible — without ever manually choosing which shop fulfills each item.

### Story 3.1: GPS Location Detection & Neighborhood Assignment

As a customer,
I want the app to automatically detect my location and assign me to my neighborhood on first launch,
So that I immediately see products available from shops near me without typing any address.

**Acceptance Criteria:**

**Given** a customer opens the app for the first time after OTP registration
**When** the app requests GPS permission
**Then** the permission request is merged with the OTP step — not a separate screen
**And** upon granting permission, GPS coordinates are captured and the nearest neighborhood is identified
**And** the customer sees a one-tap confirmation: "شارع الجيش؟ — تأكيد" before proceeding to Home

**Given** GPS permission is granted and neighborhood is confirmed
**When** the customer proceeds to the Home screen
**Then** `NeighborhoodHeader` displays the neighborhood street name (large, bold) and count of active shops
**And** the confirmed delivery address is saved as the customer's default address

**Given** GPS permission is denied or GPS is unavailable
**When** the customer cannot be auto-located
**Then** a manual area selection screen appears with a searchable list of available neighborhoods
**And** the customer can select their neighborhood to proceed

**Given** an existing customer who wants to change their delivery location
**When** they tap their neighborhood name in the header
**Then** `GPSLocationPicker` (Google Maps embedded) opens with their current pin
**And** they can drag the pin to adjust their location
**And** confirming saves the updated coordinates as their active delivery address

### Story 3.2: Save Multiple Delivery Addresses

As a customer,
I want to save and name multiple delivery addresses (Home, Work, Other),
So that I can switch between addresses for different orders without re-entering location every time.

**Acceptance Criteria:**

**Given** a customer adding a new address from their profile or checkout
**When** they tap "إضافة عنوان جديد"
**Then** `GPSLocationPicker` opens for them to place a pin
**And** after confirming the pin, they enter an optional label (Home / Work / Other or custom — single text field)
**And** the address is saved with GPS coordinates and label

**Given** a customer with multiple saved addresses at checkout
**When** the checkout flow begins
**Then** a list of saved addresses with labels is shown for one-tap selection
**And** the previously used address is pre-selected by default

**Given** a customer who wants to remove a saved address
**When** they swipe left on the address
**Then** a delete confirmation dialog appears (two-tap: swipe + confirm)
**And** the address is removed after confirmation

### Story 3.3: Home Screen — Balanced + Personalized Layout

As a customer,
I want a home screen that greets me by name, shows my neighborhood, and offers both search and category browsing from the first moment,
So that I can find what I need whether I know exactly what I want or I am browsing.

**Acceptance Criteria:**

**Given** a customer opens the app
**When** the Home screen loads
**Then** a time-aware greeting appears: "صباح الخير يا [name]" / "مساء الخير" / "مساء النور" based on device time
**And** `NeighborhoodHeader` shows street name and active shop count
**And** a full-width search bar ("دور على أي حاجة...") is the first interactive element
**And** a horizontal scrollable category chip row shows: بقالة · ألبان · صيدلية · خضار · أكل — with icon + Arabic label
**And** a "الأكتر طلباً في حيك" section shows a 2-column product grid below the categories

**Given** a customer with previous orders
**When** the Home screen loads
**Then** the suggestions section personalizes from order history
**And** an "إعادة الطلب" shortcut appears showing their last order with a one-tap reorder button

**Given** the neighborhood has no active shops yet
**When** the Home screen renders the product section
**Then** `EmptyStateScreen` "no shops yet" variant is shown: "محلاتك الحقيقية جاية قريباً" with a waitlist join CTA

**Given** the app runs on a tablet (≥600dp)
**When** the Home screen renders
**Then** the product grid switches to 3 columns
**And** the cart appears as a persistent visible side panel

### Story 3.4: Product Search Across All Neighborhood Merchants

As a customer,
I want to search for any product by name and see results from all active neighborhood merchants,
So that I find what I need without knowing or choosing which shop carries it.

**Acceptance Criteria:**

**Given** a customer types in the search bar
**When** they enter a product name
**Then** results appear within 2 seconds for a catalog of up to 500 products in the zone
**And** each result is a `ShopProductCard`: product photo + name + price (bold EGP) + source shop name + shop mini-photo + availability badge
**And** only products from merchants within the customer's delivery zone are shown
**And** products marked out-of-stock by their merchant are hidden entirely

**Given** a search with no matching results
**When** the query returns empty
**Then** `EmptyStateScreen` "no results" variant shows: "ملقيناش '[query]' — جرب '[alternative]'"

**Given** a customer taps "إضافة" on a search result
**When** the item is added
**Then** a micro-animation fires (item flies to cart icon)
**And** the nearest available merchant carrying that product is auto-assigned — customer never sees this
**And** the cart badge updates: "🛒 ٧ | ٣ محلات"

### Story 3.5: Category Browsing

As a customer,
I want to browse products by category (Grocery, Dairy, Pharmacy, Produce, Meals),
So that I can discover available products when I don't have a specific item in mind.

**Acceptance Criteria:**

**Given** a customer taps a category chip (e.g., "بقالة")
**When** the category loads
**Then** a product grid filtered to that category is shown with all matching products from neighborhood merchants
**And** the active chip is highlighted with Terracotta Gold
**And** products are sorted by proximity of their merchant to the customer's delivery address
**And** source shop name + mini-photo is visible on every product card — never hidden

**Given** a category with no available products in the neighborhood
**When** the customer taps that chip
**Then** a warm empty state is shown: "مفيش [category] متاحة دلوقتي" with a suggestion for an adjacent category

### Story 3.6: Multi-Merchant Cart Management

As a customer,
I want to view and manage my cart with items from multiple shops grouped clearly by merchant,
So that my multi-shop order feels like one seamless purchase.

**Acceptance Criteria:**

**Given** a customer who has added items from multiple merchants
**When** they open the cart
**Then** `MultiShopCartSummary` shows items grouped by merchant — each group has a section header with the shop photo and name
**And** each merchant's subtotal is shown within their group
**And** a single unified delivery fee is shown at the bottom (not per-merchant)
**And** the grand total is visible at all times before checkout — never hidden

**Given** a customer taps + or - on a cart item
**When** the quantity changes
**Then** the item quantity, merchant subtotal, and grand total update immediately (optimistic UI)

**Given** a customer removes the last item from a particular merchant
**When** the item is deleted
**Then** that merchant's section disappears from the cart automatically

**Given** a cart item becomes out-of-stock before checkout
**When** the customer tries to proceed to checkout
**Then** an inline warning highlights the unavailable item: "هذا المنتج مش متاح دلوقتي"
**And** checkout does not proceed until the item is removed or replaced

### Story 3.7: One-Tap Reorder from Order History

As a returning customer,
I want to reorder my last order with a single tap,
So that repeat purchases take seconds instead of rebuilding the cart from scratch.

**Acceptance Criteria:**

**Given** a customer who has placed at least one previous order
**When** they view the Home screen or order history
**Then** an "إعادة الطلب" shortcut shows their most recent order with item count and total

**Given** the reorder shortcut is tapped
**When** any item from the previous order is now out-of-stock
**Then** those items are excluded with a brief notice: "٢ منتج مش متاح دلوقتي وماتضافوش"
**And** all available items are added to the cart and the customer can proceed

**Given** the reorder action
**When** the previous order's merchant is no longer active
**Then** the nearest alternative merchant carrying those products is auto-assigned without requiring any manual selection from the customer

---

## Epic 4: Order Placement, Payment & Real-Time Tracking

Customers complete checkout with cash, Vodafone Cash, or InstaPay — paying a single unified delivery fee — and track their order in real time through text-based status steps with ETA range.

### Story 4.1: Checkout Flow — Location Confirm & Payment Selection

As a customer,
I want to confirm my delivery location and choose my payment method in 3 taps,
So that placing an order is fast and I always know exactly where it's going and what I'm paying.

**Acceptance Criteria:**

**Given** a customer with items in their cart who taps "إتمام الطلب"
**When** the checkout flow begins
**Then** Step 1 shows their active delivery address on a mini-map with a one-tap confirm button ("صح ده مكانك؟")
**And** Step 2 shows payment options: كاش عند الاستلام · فودافون كاش · إنستاباي
**And** Step 3 shows an order summary (items + merchants + total + delivery fee) with a final "تأكيد الطلب" button
**And** the total delivery fee is visible on Step 3 — never hidden until this moment

**Given** the customer taps "تأكيد الطلب"
**When** the order is submitted
**Then** the order is created in the backend with `status: 'pending'` and `neighborhood_id` assigned
**And** the customer sees an animated confirmation: "طلبك اتبعت! 🎉" with estimated delivery time range (e.g., "٢٠–٣٥ دقيقة")
**And** a push notification is sent within 10 seconds confirming the order with ETA

**Given** the customer is placing their first order
**When** the order is confirmed
**Then** a first-order coupon is automatically applied (free delivery or discount)
**And** the coupon amount is shown clearly on the order summary screen

**Given** the failed delivery policy display requirement
**When** the Step 3 order summary screen renders
**Then** a brief failed delivery policy statement is visible: "لو الأوردر مش وصل — [policy summary]"

### Story 4.2: Cash on Delivery Payment

As a customer,
I want to pay with cash when my order arrives,
So that I can use Hamama without needing a digital wallet or bank card.

**Acceptance Criteria:**

**Given** a customer selects "كاش عند الاستلام" at checkout
**When** the order is confirmed
**Then** the order is created with `payment_method: 'cash'`
**And** the customer sees the exact cash amount to prepare: "جهّز [X] جنيه عند الاستلام"
**And** the driver is informed this is a cash order and must collect the amount at delivery

**Given** a driver delivers a cash order
**When** they mark it as delivered
**Then** the cash amount is recorded in the order for reconciliation
**And** the order status transitions to `'delivered'` — no electronic payment confirmation needed

### Story 4.3: Vodafone Cash & InstaPay Payment

As a customer,
I want to pay digitally via Vodafone Cash or InstaPay,
So that I don't need cash ready and my payment is processed securely through a CBE-licensed gateway.

**Acceptance Criteria:**

**Given** a customer selects "فودافون كاش" or "إنستاباي" at checkout
**When** they confirm the order
**Then** the payment is processed through Paymob (CBE-licensed gateway) — no card data stored on Hamama servers
**And** for InstaPay: the transaction reference is validated before the order is confirmed — unverified transactions do not create orders

**Given** a Vodafone Cash payment request times out
**When** the Paymob API does not respond within 3 seconds
**Then** a user-friendly Arabic error appears: "فيه مشكلة في الدفع — حاول مرة تانية"
**And** payment options are shown again for retry with cart contents preserved

**Given** a failed payment transaction
**When** the first attempt fails
**Then** the system retries automatically up to 3 times within 60 seconds before failing the order
**And** if all retries fail, no order is created and the customer sees: "فشل الدفع — اختار طريقة دفع تانية"

**Given** a successful digital payment
**When** Paymob confirms the transaction via webhook `POST /api/v1/payments/webhook`
**Then** the order is created and the customer sees the animated confirmation screen
**And** the webhook endpoint enforces IP whitelisting for Paymob's IPs only

### Story 4.4: Order Cancellation Before Merchant Acceptance

As a customer,
I want to cancel my order before any merchant has accepted it,
So that I can fix a mistake without being charged.

**Acceptance Criteria:**

**Given** a customer who has placed an order with `status: 'pending'`
**When** they tap "إلغاء الطلب" on the tracking screen
**Then** a two-tap confirmation dialog appears: "عايز تلغي الطلب؟" with confirm and cancel options
**And** upon confirmation, the order `status` changes to `'cancelled'`
**And** no payment is charged (digital payment pre-authorizations are released)

**Given** a customer who tries to cancel after a merchant has accepted (status is `'accepted'` or later)
**When** they tap the cancel button
**Then** the option is disabled with the message: "مش ممكن تلغي — التاجر قبل الأوردر بالفعل"
**And** a support contact option is offered for dispute resolution

### Story 4.5: Real-Time Order Status Tracking

As a customer,
I want to see my order's current status and ETA range at all times during delivery,
So that I never wonder where my order is and feel calm while waiting.

**Acceptance Criteria:**

**Given** a customer who has placed a confirmed order
**When** they open the order tracking screen
**Then** `OrderStatusTracker` shows the 4-step stepper: بيتحضر → اتشال → في الطريق → وصل
**And** the current active step is highlighted with Terracotta Gold
**And** an ETA range is displayed (e.g., "١٥–٢٥ دقيقة") — never a precise single minute

**Given** the order status changes in the backend
**When** a Socket.IO `order:status_changed` event fires
**Then** the customer's stepper updates within 5 seconds without manual refresh
**And** the stepper visually advances to the next step with a smooth animation

**Given** the app is in the background when a status change occurs
**When** the backend updates the order status
**Then** a push notification is delivered to the customer within 10 seconds of the triggering event
**And** tapping the notification navigates directly to the order tracking screen

**Given** a customer on a slow 3G connection
**When** the order tracking screen loads
**Then** it renders within 3 seconds with the last known status shown from cache
**And** the screen falls back to polling every 30 seconds if the WebSocket connection drops

---

## Epic 5: Merchant Order Fulfillment & Offline Resilience

Merchants receive unavoidable audio alerts for incoming orders (even offline), accept with one tap, mark orders ready, and manage inventory — all through a two-button interface requiring zero digital literacy, with orders queued locally during connectivity loss.

### Story 5.1: Field Agent Merchant Onboarding Flow

As a field agent,
I want to register a new merchant's shop, set their GPS location, and add their initial product catalog in one assisted session,
So that a merchant with no digital literacy can be fully live on Hamama in under 45 minutes without touching the app themselves.

**Acceptance Criteria:**

**Given** a field agent logged in with the `field_agent` role on the Admin app
**When** they begin a new merchant onboarding session
**Then** they enter: shop name, phone number, category, and GPS pin (by standing at the shop entrance and tapping "حدد موقع المحل")
**And** the merchant's phone receives an OTP to create their account
**And** the field agent can photograph products and enter price per item — one product per screen

**Given** the field agent completes the product catalog
**When** they submit the onboarding
**Then** the merchant profile and catalog are saved with `is_active: false` pending admin approval
**And** all products default to `is_available: true` — no setup required from the merchant

**Given** the merchant's account is approved by admin
**When** the merchant logs in for the first time
**Then** they see their shop name and product count on the home screen with all products available by default

**FRs Covered:** FR-02.6
**UX-DRs Covered:** NFR-05.2 (zero free-text), NFR-05.6 (icon + Arabic label)

---

### Story 5.2: Two-Button Merchant Interface — New & Ready Orders

As a merchant,
I want a two-button home screen showing New Orders and Ready Orders,
So that I can manage all incoming and active orders without navigating or learning any complex interface.

**Acceptance Criteria:**

**Given** a merchant who opens the Merchant App
**When** the home screen loads
**Then** two tabs are visible: "أوردرات جديدة" and "أوردرات جاهزة" — nothing else on primary navigation
**And** each tab shows a badge count of pending items
**And** all interactive icons are paired with Arabic text labels — no icon-only navigation

**Given** a merchant taps "أوردرات جديدة"
**When** the tab loads
**Then** each order card shows customer first name + items summary + order time
**And** a large full-width `MerchantAcceptButton` ("قبول") is the dominant action per card
**And** a smaller "عرض التفاصيل" secondary action is available

**Given** a merchant taps "أوردرات جاهزة"
**When** the tab loads
**Then** each accepted order has a large "جاهز للاستلام" button to notify the driver

**Given** the merchant app on a tablet (≥600dp)
**When** the layout renders
**Then** master-detail layout: order list left, order detail right
**And** MerchantAcceptButton is larger for counter-use ease of tapping

**FRs Covered:** FR-05.1, FR-05.2, FR-05.3, FR-05.4
**UX-DRs Covered:** UX-DR6 (MerchantAcceptButton)
**NFRs Covered:** NFR-05.6 (icon + Arabic label)

---

### Story 5.3: Audio Alert & Lock-Screen Order Acceptance

As a merchant,
I want to receive an unavoidable audio alert and accept orders directly from the lock screen,
So that I never miss an incoming order even when my phone is across the room or the app is in the background.

**Acceptance Criteria:**

**Given** a new order arrives via Socket.IO `merchant:new_order` event
**When** the merchant app is in the background or phone is locked
**Then** a loud audio alert fires — bypassing phone silent mode (Android audio focus `STREAM_ALARM`)
**And** vibration fires simultaneously
**And** a lock-screen notification shows: customer first name, item count, and inline "قبول" action button
**And** the audio alert triggers within 5 seconds of order placement

**Given** the merchant taps "قبول" on the lock screen
**When** they accept without opening the app
**Then** order `status` transitions to `'accepted'` via `POST /api/v1/orders/:id/accept`
**And** a brief confirmation haptic fires
**And** the order moves to "أوردرات جاهزة" queue

**Given** a new order while the app is active on-screen
**When** the merchant is viewing the app
**Then** a full-screen order card overlays the current screen with `MerchantAcceptButton` dominant
**And** the audio alert still fires

**Given** the 3-minute acceptance timeout expires with no merchant response
**When** the timeout is reached
**Then** the order is automatically rejected and reassigned to another merchant
**And** the merchant sees: "انتهى وقت القبول — الأوردر راح لتاجر تاني"

**FRs Covered:** FR-05.1, FR-05.2, FR-05.3
**UX-DRs Covered:** UX-DR16 (NotificationPayloadHandler)
**NFRs Covered:** NFR-01.3 (alert ≤5s)

---

### Story 5.4: Offline Order Queue with Auto-Sync

As a merchant,
I want incoming orders to be queued locally on my device when I lose internet connectivity,
So that I never miss an order due to poor mobile signal.

**Acceptance Criteria:**

**Given** a merchant whose device loses internet connectivity
**When** a new order notification arrives
**Then** the order is stored in local SQLite queue via `sqflite` package (Flutter-native — not expo-sqlite)
**And** the audio alert fires even without internet
**And** `OfflineStateBanner` appears: "أنت offline — الأوردرات بتتحفظ محلياً" with queue count

**Given** the merchant accepts orders while offline
**When** connectivity is restored
**Then** all queued acceptances sync to backend via REST `POST /api/v1/orders/:id/accept` — never Socket.IO
**And** conflict resolution uses last-state-wins
**And** orders older than 2 hours in the queue are discarded with a Sentry log entry (NFR-03.2)

**Given** reconnection completes
**When** sync finishes
**Then** `OfflineStateBanner` shows "تم المزامنة ✓" briefly then disappears
**And** the order list refreshes from the server

**Given** offline duration up to 2 hours
**When** the device reconnects
**Then** no data is lost from the local queue during this period

**FRs Covered:** FR-05.5
**UX-DRs Covered:** UX-DR14 (OfflineStateBanner)
**NFRs Covered:** NFR-03.2 (offline 2 hours)

---

### Story 5.5: One-Tap Inventory Management (Out-of-Stock Hide)

As a merchant,
I want to hide a product that I've run out of with a single tap,
So that customers never see or order items I can't fulfill.

**Acceptance Criteria:**

**Given** a merchant viewing their product list
**When** an item runs out of stock, they tap the toggle next to that product
**Then** `is_available` is set to `false` immediately — one tap, no confirmation required
**And** the product disappears from customer search results and category browsing within 5 seconds

**Given** a hidden out-of-stock product
**When** the merchant restocks and taps the toggle again
**Then** `is_available` is set to `true` — one tap makes it available again
**And** the product reappears in customer results within 5 seconds

**Given** the default state for all merchant products
**When** a product is first added to catalog
**Then** `is_available` defaults to `true` — merchant only acts when something runs out

**FRs Covered:** FR-05.6
**NFRs Covered:** NFR-05.2 (zero free-text interaction)

---

## Epic 6: Driver Delivery Operations & Instant Cashout

Drivers receive multi-stop route display, confirm pickups per merchant, deliver with photo proof, and cash out instantly to their Vodafone Cash wallet — with a Star Driver badge system rewarding high performers.

### Story 6.1: Driver Assignment & Multi-Stop Route Display

As a driver,
I want to see all pickup stops on a single route card after accepting an order batch,
So that I can navigate efficiently without switching between screens.

**Acceptance Criteria:**

**Given** a driver is in `available` status and a new order is dispatched
**When** they receive the `driver:new_assignment` Socket.IO event
**Then** a full-screen assignment card appears with: merchant name(s), neighborhood, estimated earnings, and "قبول" / "تجاهل" buttons
**And** the audio alert fires (bypassing silent mode) within 5 seconds of dispatch

**Given** the driver taps "قبول"
**When** assignment is accepted via `POST /api/v1/orders/:id/assign-driver`
**Then** a multi-stop map view opens showing all merchant pickup pins in sequence
**And** a bottom sheet lists each stop: merchant name, items count, and distance
**And** Google Maps deeplink opens for turn-by-turn navigation to stop #1

**Given** the driver is viewing the route
**When** they tap a stop in the list
**Then** Google Maps opens with that stop as destination

**Given** the Socket.IO driver gateway under load
**When** 50 simultaneous driver sessions are active in the same zone
**Then** order dispatch events are delivered to all 50 sessions within 5 seconds with no dropped events (NFR-04.4)

**FRs Covered:** FR-06.1, FR-06.2
**UX-DRs Covered:** UX-DR7 (DriverRouteCard)
**NFRs Covered:** NFR-01.5 (dispatch ≤10s)

---

### Story 6.2: Per-Merchant Pickup Confirmation

As a driver,
I want to confirm each merchant pickup individually,
So that the system tracks exactly which items are in transit and merchants get notified.

**Acceptance Criteria:**

**Given** a driver arrives at a merchant pickup location
**When** they tap "استلمت من التاجر" on that stop's card
**Then** order status transitions to `'picked_up'` via `POST /api/v1/orders/:id/pickup`
**And** the merchant sees the order move out of their active queue
**And** the customer receives a push notification: "طلبك في الطريق إليك"

**Given** multiple merchants in a single batch
**When** the driver confirms each pickup sequentially
**Then** each confirmation is independent — no bulk confirm
**And** the route card updates to show remaining stops

**FRs Covered:** FR-06.3, FR-06.4
**NFRs Covered:** NFR-01.5

---

### Story 6.3: Delivery Photo Confirmation

As a driver,
I want to photograph the delivered items at the customer's door,
So that there is irrefutable proof of delivery and dispute protection for all parties.

**Acceptance Criteria:**

**Given** a driver arrives at the customer delivery address
**When** they tap "تسليم الطلب"
**Then** the camera opens automatically — no navigation required
**And** the driver photographs the delivered items at the door

**Given** the driver captures a photo
**When** they confirm the photo
**Then** the image uploads to object storage and the URL is saved to the order record
**And** order status transitions to `'delivered'` via `POST /api/v1/orders/:id/deliver`
**And** the customer receives a push notification: "تم توصيل طلبك بنجاح"
**And** the photo is accessible to admin for dispute resolution

**Given** the customer is a senior or the order has a remote recipient
**When** delivery is confirmed
**Then** a notification is also sent to the registered third-party phone number

**FRs Covered:** FR-06.4
**UX-DRs Covered:** UX-DR13 (DeliveryPhotoCapture)

---

### Story 6.4: Instant Cashout to Vodafone Cash

As a driver,
I want to cash out my earnings instantly to my Vodafone Cash wallet,
So that I have immediate access to my income without waiting for a weekly settlement.

**Acceptance Criteria:**

**Given** a driver with a confirmed positive earnings balance
**When** they tap "اسحب أرباحي دلوقتي" on the earnings screen
**Then** a cashout confirmation sheet shows: amount, Vodafone Cash number on file, and a "تأكيد السحب" button

**Given** the driver confirms the cashout
**When** `POST /api/v1/drivers/cashout` is called
**Then** the Paymob instant disbursement API is called
**And** the driver's wallet balance is debited immediately
**And** a `driver_cashout` transaction record is created with Paymob reference ID
**And** the driver sees: "تم التحويل — هيوصلك رسالة SMS من Vodafone"

**Given** the Paymob API fails or returns an error
**When** the cashout cannot be processed
**Then** the driver sees a retry option with error message
**And** their balance remains unchanged
**And** a Sentry alert fires with the error details

**FRs Covered:** FR-06.5, FR-06.6
**NFRs Covered:** NFR-06.6 (instant cashout)

---

### Story 6.5: Driver Earnings Dashboard

As a driver,
I want to see my daily, weekly, and monthly earnings breakdown,
So that I can track my income and plan my work schedule.

**Acceptance Criteria:**

**Given** a driver on the earnings screen
**When** the screen loads
**Then** three tabs are shown: "اليوم", "الأسبوع", "الشهر"
**And** each tab shows: completed deliveries count, total earnings, and total distance
**And** a list of recent completed orders with per-order earnings is shown

**Given** earnings data
**When** a driver taps any completed order in the list
**Then** they see: pickup location, delivery location, order value, their cut, and delivery timestamp

**FRs Covered:** FR-06.7
**NFRs Covered:** NFR-06.6

---

### Story 6.6: Star Driver Badge & Performance Visibility

As a driver,
I want to earn and display a Star Driver badge when my ratings are high,
So that I'm motivated to deliver excellent service and customers feel confident with premium drivers.

**Acceptance Criteria:**

**Given** a driver whose average rating stays ≥4.8 over their last 50 rated deliveries
**When** the rating threshold is met
**Then** their profile is automatically upgraded to `'star'` tier
**And** a Star Driver badge appears on their profile and on order assignment cards visible to customers

**Given** a Star Driver's rating drops below 4.5 over the next 30 rated deliveries
**When** the threshold is no longer maintained
**Then** the badge is automatically removed and the driver returns to standard tier

**Given** a senior customer placing an order
**When** driver assignment runs
**Then** Star Driver candidates are prioritized in the assignment algorithm

**FRs Covered:** FR-06.8, FR-06.9
**NFRs Covered:** NFR-02.3

---

### Story 6.7: VIP Driver Tier & Progression Screen

As a driver,
I want to see my tier progression from Driver to Star Driver to VIP Driver with clear advancement criteria,
So that I am motivated to improve my performance and understand what I need to achieve the next level.

**Acceptance Criteria:**

**Given** a driver on their profile screen
**When** they tap "مستواك كسائق"
**Then** a tier progression screen shows all 3 tiers in sequence: سائق عادي → سائق نجم → سائق VIP
**And** each tier displays its criteria:
  - سائق عادي: Default entry tier — all active verified drivers
  - سائق نجم: Average rating ≥4.8 over last 50+ rated deliveries
  - سائق VIP: Average rating ≥4.9 over last 200+ rated deliveries AND completion rate ≥95% AND tenure ≥3 months on platform
**And** the driver's current tier is highlighted with a badge and "أنت هنا" indicator
**And** progress toward the next tier is shown: "عندك 4.7 — محتاج 4.8 عشان تبقى نجم"

**Given** a driver reaches VIP tier criteria
**When** the nightly tier evaluation BullMQ job runs
**Then** their profile is automatically upgraded to `'vip'` tier
**And** a push notification is sent: "مبروك! وصلت لمستوى VIP — أنت من أفضل السائقين على حمامة 🏆"
**And** a VIP badge appears on their profile and on order assignment cards visible to customers

**Given** a VIP driver's metrics drop below threshold
**When** the nightly evaluation runs
**Then** their tier is downgraded with a grace warning notification 7 days before downgrade takes effect

**Given** a senior customer placing an order
**When** driver assignment runs
**Then** VIP drivers are given highest assignment priority, followed by Star Drivers — standard drivers are excluded from senior customer assignments

**FRs Covered:** FR-06.8, FR-06.9
**NFRs Covered:** NFR-02.6 (audit log for tier changes)

---

## Epic 7: Trust, Ratings, Referrals & First-Order Delight

Customers see driver identity before arrival, rate with emoji in one tap, share referral links that auto-apply discounts, and experience a celebratory animation on their first order — while seniors get trusted driver routing and remote delivery notifications.

### Story 7.1: Driver Identity Card Before Arrival

As a customer,
I want to see my driver's name, photo, and Star Driver badge before they arrive,
So that I feel safe and can identify them at my door.

**Acceptance Criteria:**

**Given** an order is in `'picked_up'` status and a driver is en route
**When** the customer opens the order tracking screen
**Then** a driver identity card is displayed showing: driver first name, profile photo, vehicle description, and Star Driver badge (if applicable)
**And** a "اتصل بالسائق" button links to a masked call (no real number exposed)

**Given** the driver has no profile photo uploaded
**When** the identity card renders
**Then** a default avatar with the driver's first initial is shown — no broken image state

**FRs Covered:** FR-07.3
**UX-DRs Covered:** UX-DR11 (DriverIdentityCard)

---

### Story 7.2: One-Tap Emoji Rating Flow

As a customer,
I want to rate my delivery experience with a single emoji tap after delivery,
So that I can give feedback in under 3 seconds without filling out a form.

**Acceptance Criteria:**

**Given** an order transitions to `'delivered'` status
**When** the customer next opens the app
**Then** a rating bottom sheet appears automatically with 5 emoji options (😡 😕 😐 😊 🤩)
**And** no text input is required — one tap submits the rating

**Given** the customer taps an emoji
**When** the rating is submitted via `POST /api/v1/orders/:id/rate`
**Then** a brief thank-you animation plays and the sheet dismisses
**And** the driver's rolling average rating updates immediately

**Given** the customer dismisses the sheet without rating
**When** they dismiss
**Then** the rating prompt does not reappear for that order — no nag loops

**FRs Covered:** FR-07.4, FR-07.5
**UX-DRs Covered:** UX-DR12 (EmojiRatingSheet)
**NFRs Covered:** NFR-02.3

---

### Story 7.3: Referral Link Generation & Auto-Apply

As a customer,
I want to share a referral link that automatically applies a discount for my friend's first order,
So that I earn a reward and my friend gets a benefit without any manual code entry.

**Acceptance Criteria:**

**Given** a customer on the referral screen
**When** they tap "شارك رابط الدعوة"
**Then** a unique deep link is generated: `hamama.app/ref/:code`
**And** the native share sheet opens with pre-filled Arabic text: "جرب Hamama — طلبك الأول بـ15 جنيه خصم!"

**Given** a new user installs the app via a referral deep link
**When** they complete OTP registration
**Then** the referral code is automatically associated with their account — no manual entry
**And** their first order checkout shows: "خصم الدعوة 15 ج.م مطبق"

**Given** the referred user completes their first order
**When** the order reaches `'delivered'` status
**Then** the referrer's account is credited with the referral reward
**And** the referrer receives a push notification: "صديقك استخدم دعوتك — كسبت مكافأتك!"

**FRs Covered:** FR-08.3, FR-08.4

---

### Story 7.4: First-Order DelightMoment Animation

As a customer,
I want to see a celebratory branded animation after my very first delivered order,
So that the experience feels memorable and reinforces my loyalty to Hamama.

**Acceptance Criteria:**

**Given** a customer whose order count transitions from 0 to 1 delivered orders
**When** the delivery confirmation screen loads
**Then** a `DelightMomentAnimation` plays — Hamama dove + confetti burst (Lottie file, ≤150KB)
**And** a message appears: "أول أوردر! حمامة بتشكرك — لازم يبقى الأول من أكتر!"

**Given** the animation plays once
**When** the user navigates away and returns
**Then** the animation does NOT replay — triggered only once per customer lifetime

**Given** the animation is running
**When** RTL layout is active
**Then** the animation mirrors correctly for Arabic reading direction

**FRs Covered:** FR-08.5
**UX-DRs Covered:** UX-DR11 (DelightMomentAnimation)

---

### Story 7.5: Senior Profile — Trusted Driver Routing & Remote Notification

As a senior customer (or their family registering on their behalf),
I want to mark my profile as a senior and register a family member's phone for delivery notifications,
So that I get trusted drivers and my family knows when my order arrives.

**Acceptance Criteria:**

**Given** a customer in profile settings
**When** they toggle "أنا كبير سن"
**Then** their profile is flagged `is_senior: true`
**And** a field appears to enter a trusted family member's phone number

**Given** a senior customer places an order
**When** driver assignment runs
**Then** only drivers with `is_verified: true` AND `average_rating >= 4.9` are eligible for assignment — this is a hard filter, not a priority sort
**And** a note appears in the driver's delivery card: "عميل كبير سن — اطرق الباب بهدوء"

**Given** a senior customer's order is delivered
**When** delivery is confirmed
**Then** a push/SMS notification is sent to the registered family phone: "[اسم التاجر] وصل طلب [اسم المنتج] لـ [اسم الكبير]"

**FRs Covered:** FR-07.6, FR-08.6

---

### Story 7.6: Merchant Public Rating Display

As a customer,
I want to see a merchant's aggregate star rating and review count on their store page,
So that I can make informed decisions about where to order from.

**Acceptance Criteria:**

**Given** a customer viewing a merchant's store page
**When** the page loads
**Then** the merchant's average star rating (1 decimal) and total review count are visible
**And** star rating is calculated from all `'delivered'` order ratings linked to that merchant

**Given** a merchant has fewer than 5 ratings
**When** their store page loads
**Then** "تقييم جديد" is shown instead of a number — no misleading low averages

**FRs Covered:** FR-08.1
**NFRs Covered:** NFR-02.3

---

## Epic 8: Merchant Business Tools & Subscription Management

Merchants see their earnings, manage their subscription tier, receive weekly celebratory nudges, and get clear warnings before trial expiry — all without needing to contact support.

### Story 8.1: Merchant Earnings Dashboard

As a merchant,
I want to see my daily, weekly, and monthly sales breakdown,
So that I can track my business performance and plan my inventory.

**Acceptance Criteria:**

**Given** a merchant on the earnings screen
**When** the screen loads
**Then** three tabs are shown: "اليوم", "الأسبوع", "الشهر"
**And** each tab shows: total orders completed, gross sales value (EGP), and Hamama platform fee deducted
**And** net earnings (take-home) are shown prominently in Terracotta Gold `#C17D3C`

**Given** the merchant taps any tab
**When** the data loads
**Then** a list of completed orders is shown with: customer first name, item count, order total, and timestamp
**And** data is paginated — 20 orders per page

**Given** the merchant taps a completed order in the list
**When** the detail view opens
**Then** they see: items sold, individual prices, delivery fee split, and net earning for that order

**FRs Covered:** FR-09.1
**NFRs Covered:** NFR-05.7

---

### Story 8.2: Subscription Tier Display & Feature Comparison

As a merchant,
I want to see my current subscription tier and what each tier offers,
So that I can understand the value of upgrading and what I'm paying for.

**Acceptance Criteria:**

**Given** a merchant on the subscription screen
**When** the screen loads
**Then** their current tier is highlighted: "تجريبي 7 أيام" / "أساسي" / "بريميوم"
**And** a feature comparison table shows what each tier includes (product limit, commission rate, priority listing)
**And** days remaining on the trial or current billing period are shown

**Given** a merchant on the Basic tier
**When** they view the Premium tier features
**Then** an "ترقية للبريميوم" CTA button is visible
**And** tapping it opens a payment sheet (Paymob) for subscription upgrade

**FRs Covered:** FR-09.2, FR-09.3

---

### Story 8.3: Weekly Top-Seller Celebratory Notification

As a merchant,
I want to receive a weekly push notification celebrating my top-selling product,
So that I feel recognized and motivated to keep my catalog updated.

**Acceptance Criteria:**

**Given** a merchant who completed at least 1 order in the past 7 days
**When** the weekly BullMQ job runs every Sunday at 10:00 AM Cairo time
**Then** a push notification is sent: "أكتر منتج اتباع الأسبوع ده: [اسم المنتج] — [عدد] أوردر 🎉"
**And** tapping the notification navigates to the earnings weekly tab

**Given** a merchant who completed zero orders in the past 7 days
**When** the weekly job runs
**Then** no notification is sent — never send a "you sold nothing" message

**NFRs Covered:** NFR-05.7

---

### Story 8.4: 7-Day Trial Expiry Alert & Subscription Gate

As a merchant,
I want to receive clear warnings as my free trial approaches expiry,
So that I can subscribe without losing access or missing orders.

**Acceptance Criteria:**

**Given** a merchant on a 7-day free trial
**When** 3 days remain before expiry
**Then** a yellow banner appears at the top of the merchant app: "باقي 3 أيام على التجربة المجانية — اشترك عشان متوقفش"

**Given** 1 day remains before expiry
**When** the merchant opens the app
**Then** the banner turns red and a modal appears on first open of that day with the subscription CTA

**Given** the trial expires and the merchant has not subscribed
**When** they attempt to view incoming orders
**Then** a full-screen paywall screen is shown — no orders are visible until a subscription is active
**And** a "تواصل معنا" support link is available

**Given** admin activates a subscription for the merchant
**When** the activation is complete
**Then** the paywall lifts immediately without requiring an app restart

**FRs Covered:** FR-09.4

---

## Epic 9: Platform Administration Dashboard

Admins monitor the entire platform in real time, approve merchants, manage accounts, export data, override payouts with full audit trail, and assign field agents to zones — all from the Next.js 15 Admin app.

### Story 9.1: Real-Time Order Monitoring Dashboard

As an admin,
I want to see all active orders across all neighborhoods on a live dashboard,
So that I can identify bottlenecks, stuck orders, and platform health at a glance.

**Acceptance Criteria:**

**Given** an admin on the orders monitoring screen
**When** the page loads
**Then** a table shows all orders in `'pending'`, `'accepted'`, `'picked_up'` status with: order ID, neighborhood, merchant, driver (if assigned), customer, elapsed time, and current status
**And** rows auto-refresh via client-side polling (`setInterval`) every 10 seconds — no manual refresh required

**Given** an order has been in `'pending'` for more than 10 minutes with no acceptance
**When** the admin views the table
**Then** that row is highlighted in red: "متأخر — لم يقبل أحد"

**Given** the admin clicks any order row
**When** the detail panel opens
**Then** they see full order timeline: created → accepted → picked_up → delivered with timestamps
**And** a "تدخل يدوي" button allows marking a step complete manually with a note logged to the audit trail

**FRs Covered:** FR-10.1
**NFRs Covered:** NFR-03.1 (real-time ops), NFR-03.5 (audit log)

---

### Story 9.2: Merchant Approval Workflow

As an admin,
I want to review and approve or reject new merchant applications,
So that only verified, quality merchants go live on the platform.

**Acceptance Criteria:**

**Given** a newly submitted merchant application (`is_active: false`)
**When** it appears in the admin approval queue
**Then** the admin sees: shop name, category, GPS location pin on map, phone number, product count, and field agent who onboarded them

**Given** the admin reviews a merchant application
**When** they tap "موافقة"
**Then** `is_active` is set to `true`
**And** the merchant receives a push notification + SMS: "تم تفعيل متجرك على Hamama — ابدأ دلوقتي!"
**And** the approval action is logged to the audit trail with admin ID and timestamp

**Given** the admin taps "رفض" with a rejection reason selected from a dropdown
**When** rejection is submitted
**Then** the merchant receives a notification: "طلبك اتراجع — [السبب]. تواصل معنا للمزيد"
**And** the rejection is logged to the audit trail

**FRs Covered:** FR-10.2
**NFRs Covered:** NFR-03.5 (audit log)

---

### Story 9.3: Account Activation & Deactivation

As an admin,
I want to activate or deactivate any user account (customer, merchant, driver),
So that I can respond to policy violations, fraud, or support requests immediately.

**Acceptance Criteria:**

**Given** an admin searching for a user by phone number
**When** the user record is found
**Then** their account status is shown: `active` / `suspended` / `pending`
**And** toggle buttons are available: "تعليق الحساب" / "تفعيل الحساب"

**Given** the admin deactivates an account
**When** deactivation is confirmed via a reason-selection modal
**Then** the user's Firebase token is revoked — they are immediately signed out across all devices
**And** all active role guards return 403 for that UID
**And** the action is logged to the audit trail with admin ID, reason, and timestamp

**Given** the admin reactivates a previously suspended account
**When** reactivation is confirmed
**Then** the user can log in again on next OTP attempt
**And** the reactivation is logged to the audit trail

**FRs Covered:** FR-10.3
**NFRs Covered:** NFR-02.6, NFR-03.5

---

### Story 9.4: Platform Data CSV Export

As an admin,
I want to export orders, users, and earnings data as CSV,
So that I can analyze platform metrics in Excel or share reports with stakeholders.

**Acceptance Criteria:**

**Given** an admin on the data export screen
**When** they select: export type (orders / users / earnings), date range, and neighborhood filter
**Then** a "تصدير CSV" button triggers `GET /api/v1/admin/export/:type` with query params

**Given** the export job runs
**When** it completes (via BullMQ for large datasets)
**Then** the CSV file downloads automatically in the browser
**And** columns use Arabic headers with UTF-8 BOM encoding for Excel compatibility

**Given** a date range spanning more than 90 days is selected
**When** the export is requested
**Then** a warning is shown: "التصدير قد يستغرق دقيقة" and the job runs async with email notification on completion

**FRs Covered:** FR-10.4
**NFRs Covered:** NFR-03.1

---

### Story 9.5: Manual Payout Override with Audit Log

As an admin,
I want to manually override a driver's payout or merchant earnings record,
So that I can correct errors, resolve disputes, or handle exceptional cases.

**Acceptance Criteria:**

**Given** an admin viewing a driver's or merchant's earnings record
**When** they tap "تعديل يدوي"
**Then** a form appears with: amount field (positive or negative adjustment), reason dropdown, and free-text notes field

**Given** the admin submits the override
**When** it is confirmed via a secondary "تأكيد التعديل" button
**Then** the balance is adjusted immediately
**And** a `manual_adjustment` transaction record is created with: admin ID, reason, amount, notes, and timestamp
**And** the affected user receives a push notification: "تم تعديل رصيدك — تواصل مع الدعم إذا كان في سؤال"

**Given** any payout override
**When** viewed in the audit log
**Then** it is flagged with a yellow "تعديل يدوي" badge distinguishing it from automated transactions

**FRs Covered:** FR-10.5
**NFRs Covered:** NFR-03.5 (audit log)

---

### Story 9.6: Field Agent Zone Assignment

As an admin,
I want to assign field agents to specific neighborhoods,
So that merchant onboarding coverage is organized and accountable.

**Acceptance Criteria:**

**Given** an admin on the field agents management screen
**When** they view a field agent's profile
**Then** a multi-select list of neighborhoods is shown with their current assignments highlighted

**Given** the admin assigns or removes neighborhood assignments
**When** they save
**Then** the field agent's `allowed_neighborhoods` array updates in the database
**And** any onboarding attempt by that agent outside their assigned zones is rejected with: "هذه المنطقة مش في نطاق عملك"

**Given** the admin views a neighborhood's coverage
**When** they open the neighborhood detail
**Then** they see: assigned field agents, active merchant count, pending approval count, and last onboarding date

**FRs Covered:** FR-10.6
**NFRs Covered:** NFR-02.6

---

## Epic 10: Accessibility, Responsive Layouts & UX Polish

Every screen works for users with visual impairments, elderly users, and tablet users — with TalkBack Arabic support, high contrast mode, auto dark mode after sunset, responsive tablet layouts, and meaningful empty states throughout the app.

### Story 10.1: In-App Accessibility Settings Screen

As a user with visual or motor impairments,
I want an in-app accessibility settings screen where I can enable high contrast, larger text, and reduce motion,
So that I can customize the app without relying on system-level settings I may not know how to access.

**Acceptance Criteria:**

**Given** any user on the profile/settings screen
**When** they tap "إعدادات سهولة الاستخدام"
**Then** a settings screen appears with toggles for:
- "تباين عالي" (High Contrast mode)
- "حجم خط أكبر" (Large Text — scales base font from 14sp to 18sp)
- "تقليل الحركة" (Reduce Motion — disables Lottie animations and transition effects)

**Given** the user enables High Contrast
**When** the toggle is saved to AsyncStorage
**Then** the entire app re-renders with WCAG AA minimum 4.5:1 contrast ratios on all text and icons
**And** the Terracotta Gold `#C17D3C` seed color is replaced with a higher-contrast variant

**Given** the user enables Reduce Motion
**When** navigating or interacting
**Then** all Lottie animations (DelightMoment, loading skeletons) are replaced with static equivalents
**And** screen transition animations are cut to instant cross-fade

**UX-DRs Covered:** UX-DR18 (AccessibilitySettingsScreen), UX-DR19 (HighContrastTheme)
**NFRs Covered:** NFR-05.3 (WCAG AA), NFR-05.4 (reduce motion), NFR-05.5 (large text)

---

### Story 10.2: TalkBack Arabic Screen Reader Support

As a visually impaired user,
I want all interactive elements to have proper Arabic accessibility labels,
So that I can navigate the entire app using TalkBack without missing any function.

**Acceptance Criteria:**

**Given** TalkBack is enabled on an Android device
**When** the user navigates any screen
**Then** every `Pressable`, `TouchableOpacity`, and custom component has an `accessibilityLabel` in Arabic
**And** icon-only buttons announce their action (e.g., "زر البحث", "زر العودة", "إخفاء المنتج")
**And** dynamic values are included in labels (e.g., "3 منتجات في السلة", "أوردر رقم 1042 في الطريق")

**Given** a screen with a list of items (orders, products, merchants)
**When** TalkBack focus moves through the list
**Then** each item announces: name, key detail, and available action — in that order

**Given** an error or toast notification appears
**When** TalkBack is active
**Then** the notification is announced via `AccessibilityInfo.announceForAccessibility` within 1 second

**UX-DRs Covered:** UX-DR20 (TalkBack Arabic support)
**NFRs Covered:** NFR-05.1 (RTL), NFR-05.3 (WCAG AA)

---

### Story 10.3: Tablet Responsive Layouts — Customer & Merchant Apps

As a user on a tablet (screen width ≥600dp),
I want the app to use master-detail layouts instead of stacked navigation,
So that I can see more information at once and use the app comfortably on a larger screen.

**Acceptance Criteria:**

**Given** a customer using a tablet (≥600dp width)
**When** they browse the product catalog
**Then** a two-column grid layout renders with merchant list on the left and product detail on the right
**And** the cart drawer opens as a persistent side panel instead of a modal sheet

**Given** a merchant using a tablet
**When** they view the orders screen
**Then** master-detail layout renders: order list on the left, order detail on the right
**And** `MerchantAcceptButton` is larger (min height 80dp) for easier counter-use tapping

**Given** a tablet in landscape orientation
**When** any modal or bottom sheet opens
**Then** it renders as a centered dialog (max width 560dp) instead of full-screen

**UX-DRs Covered:** UX-DR15 (tablet responsive), UX-DR23 (MerchantAcceptButton tablet)
**NFRs Covered:** NFR-05.5

---

### Story 10.4: EmptyStateScreen Variants

As a user encountering an empty list (no orders, no products, no results),
I want to see a helpful illustrated message instead of a blank screen,
So that I understand the context and know what action to take next.

**Acceptance Criteria:**

**Given** a customer with no order history
**When** they open the Orders screen
**Then** `EmptyStateScreen` renders with: Hamama dove illustration, "لسه ماطلبتش حاجة — اطلب دلوقتي!" and a "تسوق الآن" CTA button navigating to Home

**Given** a product search returning zero results
**When** the result list renders
**Then** `EmptyStateScreen` shows: "مفيش نتايج لـ '[query]'" and a "مسح البحث" button

**Given** a merchant with no completed orders today
**When** they view the earnings Today tab
**Then** `EmptyStateScreen` shows: "مفيش أوردرات النهارده لسه — استنى الطلبات!" with no CTA

**Given** the app has no internet connection
**When** any data-loading screen fails to fetch
**Then** `EmptyStateScreen` shows: "مفيش إنترنت — تحقق من الاتصال" with a "حاول تاني" retry button

**UX-DRs Covered:** UX-DR15 (EmptyStateScreen)
**NFRs Covered:** NFR-05.6 (icon + Arabic label)

---

### Story 10.5: Auto Dark Mode After Sunset

As a user,
I want the app to automatically switch to dark mode after sunset and back to light mode at sunrise,
So that the app is comfortable to use at night without manual adjustment.

**Acceptance Criteria:**

**Given** the user's device location (or manually selected city)
**When** the current time passes the calculated sunset time for Cairo
**Then** the app theme switches to `AppTheme.dark` — all backgrounds, surfaces, and text colors update
**And** the transition uses a 300ms cross-fade — no jarring flash

**Given** the sun rises
**When** the current time passes sunrise
**Then** the app theme switches back to `AppTheme.light` automatically

**Given** the user explicitly sets a theme in accessibility settings ("فاتح دايمًا" / "داكن دايمًا" / "تلقائي")
**When** the manual preference is saved
**Then** auto sunset switching is ONLY active when "تلقائي" is selected — manual override wins

**UX-DRs Covered:** UX-DR18 (auto dark mode)
**NFRs Covered:** NFR-05.4

## Epic 11: Customer Engagement, Retention & Phase-2 Growth Features

**Goal:** Implement the deferred Phase-2 features from the PRD: Hamama Plus subscription, scheduled/recurring orders, group ordering, loyalty points, and merchant flash deals.

**Why now:** All launch epics (1-10) are complete. These five features were explicitly marked Phase-2 in the PRD and represent the most impactful next investments for growth, retention, and monetization.

### Story 11.1: Hamama Plus — Customer Monthly Subscription

As a customer,
I want to subscribe to Hamama Plus for 99 EGP/month to get free unlimited delivery and a 10% discount on every order,
So that I save money on delivery fees and feel rewarded for my loyalty.

**Acceptance Criteria:**

**Given** a customer opens their profile, when they tap the Hamama Plus button, then a screen shows plan details (free delivery + 10% discount + 99 EGP/month) with a subscribe CTA.

**Given** a customer with an active subscription reaches checkout, when order is created, then delivery fee = 0 EGP and 10% discount applied to subtotal.

**Given** a subscription expires, when customer opens checkout, then normal pricing applies.

**NFRs Covered:** NFR-04.1 (payment security), NFR-03.1 (uptime)

---

### Story 11.2: Scheduled & Recurring Orders

As a customer,
I want to schedule an order for a specific future time and optionally repeat it weekly,
So that I receive my groceries or meals exactly when I need them without placing a new order every time.

**Acceptance Criteria:**

**Given** a customer is on checkout, when they tap the schedule button, then a date/time picker appears (min 1 hour ahead, max 7 days, 30-min slots).

**Given** a scheduled order time arrives, when the server cron triggers, then a real order is created and the merchant receives the notification at that time.

**Given** a customer has recurring orders, when they open Recurring Orders screen, then they can view, pause, or delete any active recurrence.

**NFRs Covered:** NFR-03.1, NFR-02.1

---

### Story 11.3: Group Order — Shared Cart with Friends

As a customer,
I want to create a shared cart and invite friends to add their items before we checkout together with one delivery fee,
So that our friend group saves on individual delivery charges and orders together conveniently.

**Acceptance Criteria:**

**Given** a customer creates a group cart, when they tap share, then they receive a deep link for friends to join (max 4 participants).

**Given** two participants have the group cart open, when one adds an item, then the other sees it in real-time via Socket.IO.

**Given** the creator taps checkout, when payment succeeds, then one order is placed, one driver assigned, all participants notified.

**NFRs Covered:** NFR-02.1 (real-time), NFR-04.1

---

### Story 11.4: Loyalty Points — Hamama Bweintz

As a customer,
I want to earn loyalty points on every order and redeem them for discounts,
So that I feel rewarded for my loyalty and keep using Hamama instead of switching to a competitor.

**Acceptance Criteria:**

**Given** a customer's order is delivered, when status changes to delivered, then customer earns points = 1% of net paid subtotal (1 point = 1 EGP discount value).

**Given** a customer has 10+ points at checkout, when they toggle redeem points, then up to 50 points discount applied (cannot stack with Hamama Plus or referral — highest single discount wins).

**Given** a customer has not ordered for 83 days, when the daily cron runs, then they receive a points-expiry warning FCM notification.

**NFRs Covered:** NFR-03.1, NFR-02.2

---

### Story 11.5: Merchant Flash Deals

As a merchant,
I want to create a time-limited flash deal on a specific product,
So that I can quickly move excess inventory and attract more customers during slow hours.

**Acceptance Criteria:**

**Given** a merchant creates a flash deal (10-70% off, 1h/2h/4h/8h duration), when submitted, then deal is live immediately and neighborhood customers receive FCM push.

**Given** a customer's neighborhood has active flash deals, when the home screen loads, then a Flash Deals carousel appears with product name, original price, discounted price, and countdown timer.

**Given** a deal expires before checkout, when customer checks out, then original price is applied with a toast notification.

**NFRs Covered:** NFR-02.1, NFR-02.2

## Epic 12: Phase-3 Expansion & Advanced Platform Capabilities

**Goal:** Implement the PRD Phase 3 expansion capabilities: AI recommendations, voice ordering in Arabic, recipe-to-cart, B2B corporate catering, Hamama Pay, dark-store pilots, and multi-city expansion controls.

**Why now:** Epics 1-11 have completed the MVP, operational tooling, accessibility polish, and the highest-impact Phase 2 growth features. Phase 3 should now focus on scalable demand generation, richer ordering modes, new buyer segments, and expansion infrastructure without disrupting the existing customer, merchant, driver, and admin flows.

### Story 12.1: AI Smart Recommendations

As a customer,
I want Hamama to recommend products and reorder ideas based on my history and neighborhood availability,
So that I can fill my cart faster with items I am likely to need.

**Acceptance Criteria:**

**Given** a customer has at least one delivered order,
**When** the home screen loads,
**Then** a personalized recommendations section appears with products inferred from previous purchases, reorder timing, active flash deals, and available products in the customer's current neighborhood.
**And** unavailable products, out-of-neighborhood products, and hidden merchant inventory are excluded.

**Given** a customer has no order history,
**When** the home screen loads,
**Then** recommendations fall back to neighborhood best sellers and active flash deals without showing an empty personalized state.

**Given** recommendation events are logged,
**When** a customer views or adds a recommended item,
**Then** analytics events use customer and product IDs only and do not include raw phone numbers, exact addresses, or payment data.

**NFRs Covered:** NFR-01.1, NFR-02.2, NFR-05.1

---

### Story 12.2: Recipe-to-Cart Bundles

As a customer,
I want to pick a recipe and add its ingredients to my cart in one flow,
So that I can shop for a meal without searching for every item manually.

**Acceptance Criteria:**

**Given** a customer opens the recipe section,
**When** recipes load,
**Then** recipe cards show Arabic title, serving size, estimated total price, preparation time, and an add-to-cart action.

**Given** a customer chooses a recipe,
**When** they tap add ingredients,
**Then** Hamama maps required ingredients to available neighborhood products and shows a review screen before changing the cart.
**And** each ingredient can be accepted, removed, or swapped with an available substitute.

**Given** the mapped recipe would exceed the multi-merchant cart limit,
**When** the review screen renders,
**Then** Hamama prioritizes the nearest eligible merchants and shows an Arabic message for ingredients that could not be added.

**NFRs Covered:** NFR-01.4, NFR-05.1, NFR-05.4

---

### Story 12.3: Arabic Voice Ordering

As a customer,
I want to speak an Arabic order request and review the parsed cart items,
So that I can order quickly when typing is inconvenient.

**Acceptance Criteria:**

**Given** a customer taps the microphone action for the first time,
**When** microphone permission is requested,
**Then** the app explains the permission in Arabic and continues only after explicit approval.

**Given** a customer records an Arabic voice request,
**When** speech recognition completes,
**Then** the app displays parsed products, quantities, and confidence indicators on an editable confirmation screen.
**And** no item is added to the cart until the customer confirms the parsed result.

**Given** the voice request cannot be confidently parsed,
**When** recognition fails or returns low confidence,
**Then** the app falls back to product search with the recognized text and shows a friendly Arabic retry option.

**NFRs Covered:** NFR-05.1, NFR-05.3, NFR-05.4, NFR-06.1, NFR-06.2

---

### Story 12.4: B2B Corporate Catering Accounts

As an office administrator,
I want a corporate catering account with saved office details and bulk ordering controls,
So that I can place recurring team meal or grocery orders through Hamama.

**Acceptance Criteria:**

**Given** an admin creates a corporate account,
**When** they provide company name, tax or billing reference, office address, contact phone, and default neighborhood,
**Then** the account is saved separately from personal customer profiles and can invite approved order managers.

**Given** an order manager starts a corporate catering order,
**When** they select delivery date, delivery window, budget, and participant count,
**Then** checkout supports bulk quantities, scheduled delivery, and a corporate receipt.

**Given** a corporate order exceeds configured limits,
**When** the customer attempts checkout,
**Then** Hamama blocks submission and shows an Arabic message explaining which budget, quantity, or schedule limit must be changed.

**NFRs Covered:** NFR-02.2, NFR-03.1, NFR-05.1

---

### Story 12.5: Hamama Pay Wallet Ledger & Top-Up

As a customer,
I want to top up a Hamama Pay wallet and see a clear balance history,
So that I can pay faster without re-entering payment details for every order.

**Acceptance Criteria:**

**Given** a customer opens Hamama Pay,
**When** the wallet screen loads,
**Then** it shows current balance, pending transactions, completed transactions, failed transactions, and a top-up action.

**Given** a customer initiates a top-up,
**When** Paymob confirms the payment webhook,
**Then** Hamama credits the wallet exactly once and writes an immutable wallet ledger transaction.

**Given** a duplicate, failed, or unsigned webhook is received,
**When** the backend validates the event,
**Then** wallet balance is not changed and the event is recorded for audit or retry.

**NFRs Covered:** NFR-02.4, NFR-03.4, NFR-06.3

---

### Story 12.6: Hamama Pay Checkout, Refunds & Controls

As a customer,
I want to pay orders from my Hamama Pay balance and receive refunds back to the wallet when eligible,
So that order payment and recovery feel instant and transparent.

**Acceptance Criteria:**

**Given** a customer has enough Hamama Pay balance,
**When** they select Hamama Pay at checkout,
**Then** the order total is reserved from wallet balance before order creation and captured only when the order is confirmed.

**Given** an order paid with Hamama Pay is cancelled before merchant acceptance,
**When** cancellation succeeds,
**Then** the reserved amount is released immediately and a wallet ledger entry explains the refund in Arabic.

**Given** a wallet payment fails validation or has insufficient balance,
**When** checkout is submitted,
**Then** the order is not created and the customer can choose another payment method without losing the cart.

**NFRs Covered:** NFR-02.4, NFR-03.4, NFR-05.1

---

### Story 12.7: Dark Store Pilot Fulfillment

As an operations admin,
I want to configure a Hamama-operated dark-store pilot for high-demand categories,
So that customers can receive fast fulfillment when local merchant inventory is unavailable or too slow.

**Acceptance Criteria:**

**Given** an admin creates a dark-store location,
**When** they configure city, neighborhood coverage, GPS location, operating hours, and inventory categories,
**Then** the dark store behaves as a Hamama-operated fulfillment source with clear internal ownership and audit history.

**Given** a customer searches for an item available from a dark store,
**When** local merchant inventory is unavailable or outside SLA,
**Then** the product can appear with a Hamama fulfillment label and estimated delivery time.

**Given** a dark-store item is added to a multi-merchant cart,
**When** checkout runs fulfillment assignment,
**Then** the route and delivery fee calculation include the dark-store pickup without exceeding existing stop limits.

**NFRs Covered:** NFR-01.5, NFR-03.1, NFR-04.2

---

### Story 12.8: Multi-City Expansion Controls

As an operations admin,
I want city-level launch and reporting controls,
So that Hamama can expand beyond the initial neighborhoods without mixing operational data or rollout settings.

**Acceptance Criteria:**

**Given** an admin configures a new city,
**When** they create neighborhoods under that city,
**Then** launch status, active merchants, drivers, field agents, and reporting filters are scoped by city and neighborhood.

**Given** a city is not launched yet,
**When** a customer in that city opens the app,
**Then** they see the existing waitlist or empty-state experience and cannot place orders until at least one neighborhood is active.

**Given** an admin views platform reports,
**When** they filter by city or neighborhood,
**Then** order volume, merchant performance, driver payouts, and customer growth metrics are isolated to the selected scope.

**NFRs Covered:** NFR-03.1, NFR-04.2, NFR-02.6

## Epic 13: Phase-4 Platform Maturity, Driver Transparency & Merchant Intelligence

**Phase:** 4 — Platform Maturity (2026–2027)
**Post-MVP covered:** Deferred Phase-2 features + 2027+ vision items

### Epic Overview

Epic 13 completes the platform maturity arc by adding the features consistently requested by all three user types after launch: live driver tracking (customer transparency), analytics and performance data (merchant empowerment), frictionless card payments (customer acquisition), notification control (engagement health), and executive BI dashboards (operations insight).

### Stories Summary

| Story | Title | AC |
|---|---|---|
| 13-1 | Real-time driver GPS map | Customer sees driver's live location on a map during active delivery |
| 13-2 | Merchant analytics dashboard | Merchants view revenue trends, peak hours, top-selling products |
| 13-3 | Meeza card & saved card payments | Egyptian debit card via Paymob; tokenized card save-for-later |
| 13-4 | Notification preferences center | Customers and merchants control which push notifications they receive |
| 13-5 | Admin BI reports (city & neighborhood KPIs) | Ops team views retention, cohorts, city-level order volume, driver payouts |

### Story 13-1: Real-time Driver GPS Map

**As a** customer who has placed an order,
**I want** to see my driver's live position on a map as they make their way to me,
**So that** I can plan ahead and know exactly when to come downstairs.

**Acceptance Criteria:**

1. **[Live map]** Given an order is in `picked_up` status, when the customer opens the tracking screen, then a full-screen map appears with the driver's current GPS position and the delivery address pin.
2. **[Position updates]** Given the map is open, when the driver moves, then the marker animates to the new position within 5 seconds.
3. **[ETA countdown]** Given the map is visible, when position data is received, then a live ETA (in minutes) is shown above the map, recalculated after each update.
4. **[Fallback]** Given GPS data is unavailable for >30 s, then the map hides the driver pin and shows a `جاري تحديد الموقع...` skeleton state.

### Story 13-2: Merchant Analytics Dashboard

**As a** merchant,
**I want** a dashboard showing my sales trends, peak ordering hours, and best-selling products,
**So that** I can make informed decisions about stock, opening hours, and pricing.

**Acceptance Criteria:**

1. **[Revenue chart]** Given a merchant views analytics, when they select a date range (7d / 30d / 90d), then a bar chart displays daily revenue in EGP.
2. **[Peak hours]** Given a merchant views analytics, when they select the "ساعات الذروة" tab, then a heatmap grid shows average orders per hour of day × day of week.
3. **[Top products]** Given a merchant views analytics, when they open the dashboard, then a ranked list of top 10 products by order count and revenue is displayed.
4. **[Comparison]** Given a merchant views the 30d chart, then a "مقارنة بالشهر اللي فات" delta indicator is shown (+ or − %).

### Story 13-3: Meeza Card & Saved Card Payments

**As a** customer,
**I want** to pay with my Egyptian Meeza debit card and optionally save it for future orders,
**So that** I don't need cash or a mobile wallet every time.

**Acceptance Criteria:**

1. **[Meeza card option]** Given a customer is on the checkout payment screen, when they tap "بطاقة ميزة / فيزا / ماستر", then Paymob's hosted card iframe appears pre-configured for Meeza acceptance.
2. **[Save card]** Given a successful card payment, when the customer toggles "احفظ البطاقة", then a masked card token is stored and offered for future checkouts.
3. **[Saved card checkout]** Given a customer has a saved card, when they reach checkout, then the saved card appears as a one-tap option with the last 4 digits.
4. **[Delete saved card]** Given a customer views their profile, when they tap delete on a saved card, then the token is removed and the card no longer appears at checkout.

### Story 13-4: Notification Preferences Center

**As a** customer or merchant,
**I want** fine-grained control over which push notifications I receive,
**So that** I'm not overwhelmed by irrelevant alerts.

**Acceptance Criteria:**

1. **[Preferences screen]** Given a customer opens Settings, when they tap "إشعارات", then a screen lists all notification categories with on/off toggles: Order updates, Flash deals, Loyalty rewards, Group cart invites, Promotional messages.
2. **[Merchant preferences]** Given a merchant opens their settings, when they tap "إشعارات", then toggles appear for: New orders, Order cancelled, Payout completed, Subscription expiring.
3. **[Persistence]** Given a user saves preferences, then those settings survive app restart and are synced to the backend so they apply across devices.
4. **[Critical override]** Given a user has disabled "Order updates", then order status changes (confirmed, picked up, delivered) are still delivered as they are critical.

### Story 13-5: Admin BI Reports (City & Neighborhood KPIs)

**As an** operations admin,
**I want** a business intelligence dashboard with retention cohorts, city-level KPIs, and driver payout summaries,
**So that** I can identify growth opportunities and operational bottlenecks.

**Acceptance Criteria:**

1. **[City KPI cards]** Given an admin opens the BI dashboard, when they select a city, then they see total orders, GMV (EGP), active customers, active merchants, avg. delivery time for the selected period.
2. **[Retention cohort]** Given an admin selects "استبقاء العملاء", then a weekly cohort grid displays % of customers from each signup week who placed an order in subsequent weeks.
3. **[Driver payout summary]** Given an admin selects the Drivers tab and a date range, then a table lists each driver's total trips, earnings, and average rating, exportable as CSV.
4. **[Neighborhood funnel]** Given an admin views a specific neighborhood, then a funnel shows: impressions (city GPS checks) → registered users → first order → repeat order.

**NFRs Covered:** NFR-03.1, NFR-04.2, NFR-02.6

---

## Epic 14: Phase-5 Monetization, Engagement & Live Commerce

**Phase:** 5 — Monetization & Live Commerce (2027)
**Post-MVP covered:** Phase-2 deferred items (international payments, driver gamification) + Vision 2027+ (live kitchen streaming)

### Epic Overview

Epic 14 closes the last three open items from the original PRD backlog: international card payments (diaspora use case — customers abroad paying for family orders in Egypt), driver earnings gamification (challenges and bonuses to reduce churn), and live kitchen streaming (trust, engagement, and the "local food culture" vision). Together these three features complete the full product scope planned in the original PRD.

### Stories Summary

| Story | Title | AC |
|---|---|---|
| 14-1 | International card payments (Visa/Mastercard) | Customers abroad pay with Visa/Mastercard via Paymob card iframe; no card data stored |
| 14-2 | Driver earnings gamification — challenges & bonuses | Daily/weekly delivery challenges with EGP bonuses added to cashout |
| 14-3 | Live kitchen streaming | Merchants broadcast live from their kitchen; customers discover and watch streams; Agora RTC |

### Story 14-1: International Card Payments (Visa/Mastercard)

**As a** customer abroad (diaspora use case),
**I want** to pay for orders using a Visa or Mastercard international credit/debit card,
**So that** I can send grocery and home-goods orders to my family in Egypt even without an Egyptian mobile wallet.

**Acceptance Criteria:**

1. **[Card option at checkout]** Given a customer opens payment selection, then "بطاقة دولية (Visa / Mastercard)" appears as a payment option.
2. **[Paymob card iframe]** Given a customer selects international card payment, then a Paymob card collection iframe (WebView) opens; no card data is stored on Hamama servers (PCI-DSS).
3. **[Successful payment]** Given Paymob webhook confirms success, then the order moves to accepted flow and the customer receives a push notification.
4. **[Failed payment]** Given Paymob returns declined, then the order stays in `pending_payment`; the customer sees an Arabic retry error.
5. **[3DS support]** Given 3D Secure is required, the WebView follows the redirect and the flow completes via webhook.
6. **[Masked card in order history]** Given an order paid by international card, then the last 4 digits and card brand are visible to customer and admin.
7. **[No card data stored]** Hamama stores only: Paymob transaction ID, masked last-4 digits, card brand — never PAN, CVV, or expiry.

**NFRs Covered:** NFR-02.4, NFR-06.3, NFR-06.4

### Story 14-2: Driver Earnings Gamification — Challenges & Bonuses

**As a** driver,
**I want** to see daily and weekly earning challenges with bonus rewards,
**So that** I stay motivated to complete more deliveries and earn extra income.

**Acceptance Criteria:**

1. **[Challenges screen]** Given a driver taps "التحديات", then daily and weekly challenges appear with progress bars, targets, and bonus amounts (EGP).
2. **[Daily challenges]** Up to 2 daily challenges (e.g., "أكمل 5 توصيلات → +10 EGP").
3. **[Weekly challenges]** Up to 2 weekly challenges (e.g., "أكمل 30 توصيلة → +50 EGP").
4. **[Progress updates]** Given a driver completes a delivery, then challenge progress updates within 30 seconds.
5. **[Completion celebration]** Given a driver completes a challenge, then a 🏆 badge and bonus notification appear.
6. **[Bonus in cashout]** Given a driver requests cashout, then challenge bonuses are included with a separate line item "مكافآت التحديات: +X EGP".
7. **[Admin management]** Given an admin opens Driver Challenges admin page, then they can view and deactivate challenge definitions.
8. **[City scope]** Challenges respect city scope — drivers only see challenges for their city.

**NFRs Covered:** NFR-01.5, NFR-05.1

### Story 14-3: Live Kitchen Streaming

**As a** customer,
**I want** to watch a live video stream from a merchant's kitchen,
**So that** I can see my food being made fresh and feel connected to local food culture.

**Acceptance Criteria:**

1. **[Merchant starts stream]** Given a merchant taps "بث مباشر", then a live stream begins; a 🔴 indicator appears on the merchant card in all customers' home screens in the same neighborhood.
2. **[Customer discovers streams]** Given a merchant is live, then a "مطابخ مباشرة 🔴" section appears on the customer home screen above categories.
3. **[Customer watches]** Given a customer taps a live thumbnail, then a full-screen player opens with merchant name, viewer count, and "اطلب الآن" shortcut.
4. **[Stream ends]** Given a merchant ends the stream, then customers see "انتهى البث" and the live section is removed.
5. **[Viewer count]** Viewer count updates every 10 seconds for both merchant and customers.
6. **[Recording opt-out]** Streams are not saved by default; merchants may enable VOD replay for last 24 hours.
7. **[Privacy]** Screenshot prevention enabled; a "بلّغ عن البث" report button is visible to customers.

**NFRs Covered:** NFR-02.2, NFR-05.1, NFR-05.4
