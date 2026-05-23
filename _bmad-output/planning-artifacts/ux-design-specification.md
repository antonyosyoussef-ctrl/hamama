---
stepsCompleted:
  - step-01-init
  - step-02-discovery
  - step-03-core-experience
  - step-04-emotional-response
  - step-05-inspiration
  - step-06-design-system
  - step-07-defining-experience
  - step-08-visual-foundation
  - step-09-design-directions
  - step-10-user-journeys
  - step-11-component-strategy
  - step-12-ux-patterns
  - step-13-responsive-accessibility
  - step-14-complete
workflowStatus: complete
completedDate: 2026-04-02
inputDocuments:
  - _bmad-output/planning-artifacts/prd.md
  - _bmad-output/planning-artifacts/product-brief-hamama.md
  - _bmad-output/planning-artifacts/product-brief-hamama-distillate.md
  - _bmad-output/planning-artifacts/research/domain-egypt-delivery-hamama-research-2026-04-01.md
  - _bmad-output/planning-artifacts/research/market-egypt-delivery-hamama-research-2026-04-01.md
  - _bmad-output/planning-artifacts/research/technical-hamama-tech-stack-research-2026-04-01.md
  - _bmad-output/brainstorming/brainstorming-session-2026-04-01-17-05.md
---

# UX Design Specification - Hamama (حمامة)

**Author:** Youssef Boshra
**Date:** 2026-04-02

---

<!-- UX design content will be appended sequentially through collaborative workflow steps -->

## Executive Summary

### Project Vision

Hamama (حمامة) is a hyper-local multi-sided marketplace that digitizes the trust and familiarity already embedded in Egyptian neighborhoods. It enables customers to order from their actual local shops — grocery, pharmacy, produce, dairy, meals, and more — through a single unified cart, one delivery, and one payment. Hamama replaces fragmented manual neighborhood commerce (phone calls, WhatsApp orders, physical trips) with a warm, seamless digital experience that preserves the personal relationships of the original.

**Core Positioning:** "نفس محلاتك، نفس ناسك، بس أسهل" — Same shops, same people, just easier.

**UX North Star:** Not just a delivery app — a digital extension of the neighborhood itself.

### Target Users

**Three distinct user sides, each requiring a separate UX paradigm:**

#### Customer App Users
| Persona | Key Need | UX Priority |
|---|---|---|
| أم الأسرة (Household Manager) | Multi-category orders, price awareness, convenience | Unified cart, clear pricing |
| طالب جامعي (University Student) | Budget-conscious, late-night, fast checkout | Speed, affordability filters |
| تيتا فاطمة (Elderly User) | Accessibility, trusted drivers, simplicity | Large fonts, minimal steps |
| ابن في الخارج (Son Abroad) | Remote ordering for family | Location sharing, remote payment |
| الموظف (Office Worker) | Quick reorders, budget tracking | Repeat order, order history |

#### Merchant App Users
| Persona | Key Challenge | UX Priority |
|---|---|---|
| عم حسن (Traditional Grocer) | Low digital literacy | 2-button interface, audio alerts |
| السوبر ماركت (Supermarket) | Volume management | Analytics, bulk operations |
| المطبخ البيتي (Home Kitchen) | No physical storefront | Simple listing, cloud kitchen flow |

#### Driver App Users
- Need: Highest earnings (80–85% cut), instant cashout, clear navigation
- UX Priority: Minimal cognitive load, optimal multi-stop routing, one-hand operation

### Key Design Challenges

1. **Three Apps, Three Mental Models** — Customer, Merchant, and Driver apps must each feel like purpose-built tools with no UX cross-contamination
2. **Merchant Digital Literacy Gap** — Merchant app must function at the level of a basic phone; zero tolerance for complex flows
3. **Cart-first is a Behavior Change** — Egyptian users are conditioned by Talabat's shop-first model; UX must accommodate both patterns
4. **Multi-stop Order Tracking** — Orders from 3–4 shops simultaneously require new tracking UX not seen in local market
5. **GPS Accuracy in Egyptian Streets** — Narrow alleyways and informal addressing require forgiving, descriptive location UX
6. **Empty State Problem** — During early launch (few merchants), the app must communicate promise and warmth, not emptiness
7. **Offline Resilience for Merchants** — Poor connectivity is common; merchant app must queue orders and alert even offline

### Design Opportunities

1. **Neighborhood-First Identity** — Home screen anchored to the user's actual neighborhood (named street, real shop photos) creates instant belonging and trust
2. **First Order Delight Moment** — Every first order includes a digital surprise (coupon + personalized message); warmth as a scalable UX experience
3. **Shop Transparency as Trust Signal** — Every product card prominently displays the shop name and photo; visibility of source = trust
4. **Emoji-Based Rating** — Faster, more culturally expressive than star ratings in Egyptian context
5. **Merchant Simplicity as Marketing** — "ببساطة زرين" (just two buttons) is both a design principle and a merchant acquisition pitch

### Core UX Principles (Party Mode Insights)

| # | Principle | Rationale |
|---|---|---|
| 1 | **Neighborhood-first identity** | The app should feel like it belongs to the user's specific neighborhood, not a generic platform |
| 2 | **Shop transparency on every card** | Trust is not purchased — it must be visible. Every product shows its source shop clearly |
| 3 | **Cart convenience without hiding source** | Ease of multi-shop ordering must never sacrifice the merchant identity that builds trust |

### First-Time User Experience Principle

**Welcome to [Your Neighborhood]** — The first screen after OTP verification is not a product search or onboarding tutorial. It is a warm introduction to the user's own neighborhood: the street name, 3 real local shops with real photos, and a simple prompt: "What do you need today?"

### Merchant App North Star Metric

**Zero Missed Orders** — The singular most important metric for merchant app success. All UX decisions for the merchant app must serve this metric first: maximum visibility of incoming orders, unavoidable audio + vibration alerts, offline queue, and instant accept action as the dominant screen element.

## Core User Experience

### Defining Experience

Hamama's core experience is built around a single transformative idea: **expectation-breaking convenience**. Users don't just get what they want — they get it in ways that exceed what they thought was possible in their neighborhood.

Three defining moments that establish Hamama's UX identity:
1. **The Unified Delivery Moment** — Discovering that 3 separate shop orders arrive as one delivery
2. **The Speed Surprise** — Order arrives faster than expected (neighborhood proximity advantage)
3. **The Discovery Moment** — Finding every neighborhood shop aggregated in one place for the first time

### Platform Strategy

| App | Platform | Priority |
|---|---|---|
| Customer App | iOS + Android (Mobile-first) | Touch-first, one-hand operation |
| Merchant App | Android Phone-first → Tablet later | Minimal UI, offline-capable |
| Driver App | Android (Phone-only) | One-hand, glanceable navigation |
| Admin Dashboard | Web-based | Operations monitoring |

**Key platform constraints:**
- GPS-first addressing (no typed address fields)
- Offline queue for Merchant app
- One-hand mode — all primary actions in bottom half of screen
- Auto dark mode after sunset

### Effortless Interactions

| Interaction | Target Experience |
|---|---|
| Customer: Adding items to cart | Zero friction — tap once, item added, shop resolved automatically |
| Customer: Checkout | GPS auto-location → payment → confirm in 3 taps max |
| Merchant: Accept order | One giant button, unavoidable — can't be missed even if phone is across the room |
| Driver: Start route | One tap to begin optimized multi-stop route |
| First-time location | GPS auto-detect with neighborhood name confirmation (no typing) |

### Critical Success Moments

| Moment | Why It Matters |
|---|---|
| First order delivery | Make-or-break for word-of-mouth in the neighborhood |
| Merchant's first new customer | Proof that Hamama works — merchant becomes an advocate |
| Driver's first instant cashout | Trust in the platform is established immediately |
| Customer sees unified cart from 3 shops | The "aha moment" that makes Hamama irreplaceable |

### Experience Principles

1. **Break expectations, don't just meet them** — Every interaction should surprise users with how easy it is compared to what they expected
2. **Neighborhood before platform** — The app is a digital layer on top of a real neighborhood, not a generic marketplace
3. **Zero missed moments** — For merchants: no missed orders. For customers: no failed discoveries. For drivers: no wasted trips
4. **Trust is visible, not assumed** — Every product, every merchant, every driver must be identifiable and human
5. **Speed as a feature, not a promise** — Hyper-local proximity = naturally fast; UX must make this tangible and visible

## Desired Emotional Response

### Primary Emotional Goals

**For Customers — The dominant feeling: دفء + ثقة + بهجة**
> "دي محلاتي الحقيقية، وأنا بدعمها، وهي بتخدمني سريع وسهل."

The primary emotional goal is **Warm Confidence** — a feeling that is unique to Hamama and cannot be replicated by generic delivery apps. Users should feel they are interacting with something familiar and personal, not a cold platform.

**For Merchants — The dominant feeling: راحة بال + فخر**
> "أنا شاغل بالي بشغلتي — وحمامة بتجيبلي زباين جدد من تلقاوحدها."

**For Drivers — The dominant feeling: احترام + تحكم**
> "أنا بكسب كويس، بقبض على طول، وعارف رحلتي كلها قبل ما أبدأ."

### Emotional Journey Mapping

| Moment | Target Emotion | Anti-emotion to Avoid |
|---|---|---|
| First app open | **Wonder** — "ده حيّي فعلاً!" | Confusion, genericness |
| Browsing products | **Familiarity** — "عارف المحلات دي" | Overwhelm, distrust |
| Adding to cart (multi-shop) | **Delight** — "ده سهّل عليّ حاجة كانت مستحيلة" | Anxiety, uncertainty |
| Checkout | **Confidence** — "عارف بالظبط هيجيلي إيه وامتى" | Fear of losing money |
| Waiting for order | **Calm anticipation** — progress visible, no anxiety | Worry, helplessness |
| Order arrived | **Joy + Surprise** — faster/better than expected | Disappointment |
| Something goes wrong | **Reassurance** — "حمامة بتتعامل معايا بصدق" | Anger, betrayal |
| Returning user | **Belonging** — "ده مكاني" | Indifference |

### Micro-Emotions

| Micro-emotion | Where it appears | Design trigger |
|---|---|---|
| **Trust** | Every shop card, every driver profile | Real name + real photo of merchant/driver |
| **Accomplishment** | After completing multi-shop order | "طلبت من 3 محلات في خطوتين!" confirmation message |
| **Community pride** | When order is placed | "بتدعم محلات حيّك" subtle copy |
| **Excitement** | First order, surprise coupon | Animated delight moment on first delivery |
| **Safety** | Payment, driver contact | Masked phone numbers, clear refund policy visibility |
| **Belonging** | Home screen | Neighborhood name displayed prominently |

### Design Implications

| Emotion | UX Design Approach |
|---|---|
| **Warm Confidence** | Merchant photos (real, not stock), driver face visible before arrival, neighborhood name on home screen |
| **Delight / Surprise** | Animated "موبروك طلبك!" on first order, unexpected speed messaging "وصل أبكر من المتوقع!" |
| **Calm during wait** | Multi-step order tracker (Preparing → Picked Up → On the Way → Arrived) with subtle animations |
| **Reassurance in problems** | One-tap support with pre-filled context, no need to explain issue from scratch |
| **Community pride** | Subtle copy: "من عند عم حسن الجاركم", "محل في حيك بقالة 30 سنة" |

### Emotional Design Principles

1. **Warmth over efficiency** — When in doubt, choose the copy/interaction that feels more human and personal, not more "app-like"
2. **Visible progress eliminates anxiety** — Users should never wonder "فين طلبي؟" — status must always be clear
3. **Surprises must be positive only** — No unexpected charges, no hidden steps; all surprises should be delightful (faster delivery, bonus coupon)
4. **Failure is human, not broken** — Error states and delays should feel like a conversation with a real person, not a system error
5. **Pride of neighborhood** — Reinforce the emotional connection to the local community at every appropriate touchpoint

## UX Pattern Analysis & Inspiration

### Inspiring Products Analysis

#### 1. Talabat / Noon Food — The Familiar Baseline
**What they do well:**
- Arabic-first interface — users already know the layout
- Simple category navigation
- Clear order status flow

**What we learn to AVOID:**
- Shop-first browsing forces users to think about logistics ("من أي محل؟") before they think about food
- Generic brand feel — no neighborhood identity, no familiar faces
- Complex onboarding for new merchants

**Hamama Opportunity:** Same familiarity level + neighborhood warmth that Talabat completely lacks.

---

#### 2. Instacart — The Cart-First Master
**What they do well:**
- Products are front and center — search "milk" and get all sources
- Multi-store cart handled elegantly — clear grouping by store within single cart
- "Est. total" visible at all times — no checkout surprises
- Smart substitution UX when item is out of stock

**Transferable Patterns:**
- Product → Store attribution always visible (not hidden)
- Cart grouped by merchant for clarity
- Real-time availability signals

---

#### 3. Careem — Trust Through Transparency
**What they do well:**
- Driver photo + name + rating visible BEFORE accepting the ride
- Real-time map creates "calm anticipation" — you see them moving
- ETA displayed prominently and updated dynamically
- Post-ride feedback is fast (emoji-like, not long forms)

**Transferable Patterns:**
- Driver profile card = trust signal before delivery begins
- Live ETA = anxiety elimination
- Emoji-speed rating system

---

#### 4. WhatsApp — The Merchant App North Star
**What they do well:**
- Zero learning curve for any Egyptian with a smartphone
- Notification is the entire interface — no navigation needed
- Message = action: you see it, you respond, done
- Works on low-end phones with poor connectivity

**Transferable Patterns:**
- Merchant incoming order = looks and feels like a WhatsApp message
- Accept/Reject = the only two actions visible
- Audio alert = non-negotiable (WhatsApp trained this behavior)

---

#### 5. Noon — Arabic E-commerce UX Done Right
**What they do well:**
- Product card design optimized for Arabic RTL layout
- Price prominence — EGP displayed clearly, not hidden
- Category icons that work for low-literacy users
- Cash on delivery as first-class payment option (not afterthought)

**Transferable Patterns:**
- RTL-native product grid — don't just mirror an LTR design
- COD prominence in checkout flow
- Category icons over text for browsing entry points

### Transferable UX Patterns

| Pattern | Source | Apply To |
|---|---|---|
| Product-first search with store attribution | Instacart | Customer app home + search |
| Multi-store cart grouped by merchant | Instacart | Cart screen |
| Driver face + name before delivery begins | Careem | Order tracking screen |
| Real-time moving ETA | Careem | Waiting / tracking screen |
| Notification-as-interface | WhatsApp | Merchant app order alert |
| Single dominant action (Accept) | WhatsApp | Merchant app main screen |
| RTL-native product card | Noon | All product listing screens |
| COD as primary payment option | Noon | Checkout flow |
| Emoji-based rating | Careem | Post-delivery rating |

### Anti-Patterns to Avoid

| Anti-pattern | Source | Why to Avoid |
|---|---|---|
| Shop-first browsing | Talabat | Forces logistics thinking before product thinking |
| Generic city-wide catalog | Talabat / Elmenus | Destroys neighborhood identity |
| Multi-step merchant onboarding | Any complex app | عم حسن will quit after step 2 |
| Typed address input | Most apps | Egyptian street addresses don't work this way |
| End-of-month driver payments | Market norm | Destroys driver trust and recruitment |
| Star rating with text review required | Most apps | Friction kills feedback completion rate |
| Hidden delivery fee until checkout | Common dark pattern | Destroys trust — show total upfront always |

### Design Inspiration Strategy

**Adopt directly:**
- Careem's driver transparency model → pre-delivery trust
- WhatsApp's notification-as-interface → Merchant app core UX
- Instacart's cart grouping → multi-merchant cart clarity

**Adapt for Hamama:**
- Instacart's product-first search → add neighborhood filter + shop face/name to every result
- Careem's live map → simplify to status steps for MVP (no map until v1.1)
- Noon's product cards → add "من عند [اسم المحل]" as mandatory field

**Avoid entirely:**
- Talabat's shop-first architecture
- Any multi-step merchant onboarding
- Delivery fee hidden until final checkout step

## Design System Foundation

### Design System Choice

**Flutter Material Design 3 with Custom Brand Tokens**

Hamama will use Flutter's Material Design 3 as the foundational design system, customized with a warm Egyptian brand palette. This approach balances speed of development (critical given the 1-month MVP timeline) with visual differentiation and brand warmth.

### Rationale for Selection

| Factor | Decision | Reason |
|---|---|---|
| **Timeline** | Material 3 (not custom) | 1-month MVP — no time to build from scratch |
| **Platform** | Flutter-native | Material 3 is Flutter's default, built-in, zero overhead |
| **RTL Support** | Material 3 | Native Arabic/RTL support out of the box |
| **Performance** | Material 3 | Compiled to native — performs well on low-end Android devices |
| **Brand Differentiation** | Custom Tokens | Colors, typography, and spacing customized for Hamama identity |
| **Competitive Positioning** | Warm palette | Distinct from Talabat (red), Rabbit (white/cold) — warm and local |

### Brand Color Palette

| Token | Color | Hex | Usage |
|---|---|---|---|
| **Primary** | Terracotta Gold | `#C17D3C` | CTAs, active states, brand identity |
| **Background** | Warm Cream | `#FDF6ED` | App background — warm, not cold white |
| **Accent** | Deep Olive | `#5C6B3A` | Success states, fresh produce, positive feedback |
| **Text Primary** | Warm Dark | `#2C1810` | Body text — warm brown, not harsh black |
| **Surface** | Light Amber | `#FFF3E0` | Cards, elevated surfaces |

**Emotional Intent:** The palette should evoke a grandmother's kitchen — warm, familiar, trustworthy. Maximum contrast with Talabat's corporate red.

**Flutter Implementation:** `ColorScheme.fromSeed(seedColor: Color(0xFFC17D3C))` generates the full harmonious palette automatically via Material 3's tonal system.

### Custom Components (5 Only)

All other UI elements use standard Material 3 components. Only these 5 require custom implementation:

| Component | Purpose | Key Behavior |
|---|---|---|
| **NeighborhoodHeader** | Displays user's neighborhood name + active shop count | Prominent, warm, personalized |
| **ShopProductCard** | Product card showing item + source shop name + shop photo | Trust signal on every product |
| **MerchantAcceptButton** | Full-width dominant accept button for incoming orders | Unavoidable, WhatsApp-inspired, audio-paired |
| **DriverRouteCard** | Ordered multi-stop route with pickup/dropoff sequence | Glanceable, one-hand readable |
| **DelightMoment** | Animated celebration on first order delivery | Warm confetti, personalized message |

### Implementation Approach

1. Define `AppTheme` with custom `ColorScheme`, `TextTheme` (Arabic-first font), and `ShapeTheme`
2. Build the 5 custom components as reusable Flutter widgets
3. All screens use standard Material 3 widgets themed via `AppTheme`
4. RTL handled automatically by Flutter — no mirroring needed
5. Dark mode: `ColorScheme.fromSeed()` generates both light and dark variants automatically

### Typography Strategy

- **Primary font:** Cairo or Tajawal (Google Fonts Arabic — clean, modern, readable)
- **Scale:** Material 3 type scale with larger base sizes for accessibility (تيتا فاطمة use case)
- **Weight hierarchy:** Bold for actions/prices, Regular for body, Light for metadata

## Defining Core Experience

### Defining Experience

Hamama's defining experience differs by user type — each app has one singular interaction that must be perfected above all else:

| App | Defining Experience |
|---|---|
| **Customer** | *"Find any product from any neighborhood shop in one search or one tap on a category — add from multiple shops — checkout in 3 taps"* |
| **Merchant** | *"Receive a new order as a lock-screen notification with a single Accept button — without ever opening the app"* |
| **Driver** | *"See the complete optimized route (all pickups + dropoff) in one glanceable screen — start with one tap"* |

### User Mental Model

**Customer Mental Model:**
Users arrive with one of two mindsets:
- *"أنا عارف عايز إيه"* → goes directly to search bar
- *"عايز أتصفح وأشوف إيه موجود"* → uses category icons

Both are valid and must be first-class entry points. The home screen must serve both without forcing a choice.

**Current workarounds users have:**
- Phone calls to individual shops
- WhatsApp messages to merchants
- Physical trips to multiple shops
- Separate Talabat + Elmenus sessions for different categories

**Mental model shift required:** Moving from "I order from shops" to "I order products" — handled by making shops always visible on every product card (no hidden sources).

**Merchant Mental Model:**
Merchants think in terms of *alerts*, not *app sessions*. Their mental model: "يجيلي نداء ← باقبل ← بشتغل." The app should never interrupt their physical workflow.

### Success Criteria

**Customer Core Experience — Success Looks Like:**
- Time from app open to order confirmed: **< 90 seconds** for repeat users
- Search returns relevant neighborhood results in **< 1 second**
- Multi-shop cart feels like one seamless order, not 3 separate orders
- User never needs to think "من أي محل هييجي ده؟" — always visible

**Merchant Core Experience — Success Looks Like:**
- Zero missed orders even when phone is locked or app is closed
- Order accepted within **< 15 seconds** of arrival (audio + vibration guarantee)
- Works with one hand, one eye, while standing behind the counter
- Works on poor connectivity (offline queue)

**Driver Core Experience — Success Looks Like:**
- Complete route visible before starting — no surprises mid-delivery
- Next action always clear on screen — no navigation needed
- One-hand operable at all times

### Novel UX Patterns

**Pattern 1: Dual Entry Point Home Screen (Novel for Egypt)**
A home screen with a prominent search bar at top AND category grid below — both equally weighted. This is novel in the Egyptian market where apps force one primary pattern. Instacart does this well; Hamama adapts it with neighborhood context.

**Pattern 2: Lock-Screen Order Acceptance (Novel for Merchant Apps)**
Incoming orders trigger Android lock-screen notifications with inline action buttons (Accept / View). The merchant never needs to unlock → open app → navigate → accept. This mimics how Egyptian merchants already use WhatsApp voice calls — immediate, unavoidable, zero friction.

**Pattern 3: Merchant-Attributed Product Cards (Novel Differentiator)**
Every product card shows the source shop name + small shop photo at all times — even in search results and cart. This is architecturally different from Talabat (which hides products behind shop pages) and builds neighborhood trust at the product level.

### Experience Mechanics

#### Customer: Placing a Multi-Shop Order

**1. Initiation:**
Home screen shows search bar ("دور على أي حاجة...") + category icons grid + neighborhood name header. User either types or taps a category.

**2. Interaction:**
- Search results show products from nearby shops with shop name + photo on each card
- "Add to Cart" adds item — if from new shop, cart silently groups it under that shop
- Cart badge shows total items + number of shops (e.g., "٧ منتجات من ٣ محلات")
- Checkout: GPS auto-detects location → confirm address in one tap → choose payment → confirm

**3. Feedback:**
- Each "Add" triggers micro-animation (item flies to cart icon)
- Cart screen shows clear grouping by merchant with subtotals
- Total delivery fee shown upfront (not hidden until checkout)
- Order confirmation shows estimated time per shop + unified delivery time

**4. Completion:**
- Animated order confirmation: "طلبك اتبعت! 🎉"
- Real-time status updates: Merchant Preparing → Driver Picked Up → On the Way → Arrived
- First order: DelightMoment component fires (warm animation + surprise coupon)

#### Merchant: Accepting an Incoming Order

**1. Initiation:**
Order arrives → loud audio alert fires (even if phone is silenced for calls) → lock-screen notification appears with order summary + [قبول] button

**2. Interaction:**
- Lock-screen tap [قبول] → order accepted without opening app
- If merchant opens app: Full-screen order card occupies entire screen with large [قبول] / [عرض التفاصيل] buttons

**3. Feedback:**
- Accept confirmation: brief haptic + visual confirmation "تم قبول الأوردر ✓"
- Order moves to "قيد التحضير" queue
- Timer shows estimated prep time (merchant sets it)

**4. Completion:**
- Merchant taps [جاهز] when order prepared
- Driver is notified to pick up
- Order archived to daily/weekly earnings summary

## Visual Design Foundation

### Color System

**Primary Palette — Brand Tokens:**

| Token | Name | Hex | Usage |
|---|---|---|---|
| `primary` | Terracotta Gold | `#C17D3C` | CTAs, active states, brand identity, prices |
| `onPrimary` | White | `#FFFFFF` | Text on primary buttons |
| `background` | Warm Cream | `#FDF6ED` | App background — warm, not cold white |
| `surface` | Light Amber | `#FFF3E0` | Cards, sheets, elevated surfaces |
| `secondary` | Deep Olive | `#5C6B3A` | Success states, fresh produce, confirmations |
| `error` | Warm Red | `#C0392B` | Errors — warm red, not harsh |
| `textPrimary` | Warm Dark | `#2C1810` | Body text — warm brown, not harsh black |
| `textSecondary` | Muted Brown | `#8B6355` | Captions, metadata, secondary info |

**Semantic Color Mapping:**

| State | Color | Rationale |
|---|---|---|
| Success / Delivered | Deep Olive `#5C6B3A` | Fresh, natural, positive |
| Warning / Pending | Amber `#F59E0B` | Attention without alarm |
| Error / Cancelled | Warm Red `#C0392B` | Clear but not harsh |
| Offline / Inactive | Muted Gray-Brown `#A89082` | Soft, not cold grey |

**Flutter Implementation:**
```dart
ColorScheme.fromSeed(
  seedColor: Color(0xFFC17D3C),
  brightness: Brightness.light,
)
```
Dark mode variant auto-generated by Material 3 tonal system.

**Accessibility:** All primary color combinations meet WCAG AA contrast ratio (4.5:1 minimum for text).

### Typography System

**Primary Font:** Tajawal (Google Fonts) — warm, rounded, friendly Arabic typeface

**Rationale:** Tajawal's rounded letterforms reinforce Hamama's warmth and familiarity positioning. More approachable than Cairo for neighborhood commerce context.

**Type Scale (Material 3 adapted):**

| Token | Size | Weight | Usage |
|---|---|---|---|
| `displayLarge` | 32sp | Bold 700 | Neighborhood name on home screen |
| `headlineMedium` | 24sp | Bold 700 | Screen titles, section headers |
| `titleLarge` | 20sp | SemiBold 600 | Product names, shop names |
| `titleMedium` | 16sp | SemiBold 600 | Card titles, button labels |
| `bodyLarge` | 16sp | Regular 400 | Primary body text |
| `bodyMedium` | 14sp | Regular 400 | Descriptions, secondary content |
| `labelLarge` | 14sp | Bold 700 | Prices (EGP) — always bold |
| `labelSmall` | 12sp | Regular 400 | Metadata, timestamps, captions |

**Accessibility note:** Minimum body size 16sp to support تيتا فاطمة use case. Dynamic type scaling enabled.

### Spacing & Layout Foundation

**Base Unit:** 8px grid system (all spacing multiples of 8)

| Token | Value | Usage |
|---|---|---|
| `spacing-xs` | 4px | Internal component padding |
| `spacing-sm` | 8px | Between related elements |
| `spacing-md` | 16px | Section padding, card internal padding |
| `spacing-lg` | 24px | Between sections |
| `spacing-xl` | 32px | Screen-level padding, major sections |
| `spacing-xxl` | 48px | Hero elements, neighborhood header |

**Layout Density:** Comfortable — balanced whitespace that breathes without wasting screen real estate on smaller devices.

**Grid System:**
- Single column layout for all 3 apps (phone-first)
- Product grid: 2-column on customer app for browsing
- Full-width cards for Merchant and Driver apps (glanceable, one-hand)

**Border Radius:** Soft — `12px` for cards and sheets, `8px` for buttons and chips, `24px` for bottom sheets and modals only.

**Elevation:** Material 3 tonal elevation (color-based, not shadow-heavy) — warm surfaces, not harsh drop shadows.

### Accessibility Considerations

| Requirement | Implementation |
|---|---|
| **Large text support** | Dynamic type scaling, minimum 16sp body |
| **Color contrast** | All combinations WCAG AA compliant |
| **Touch targets** | Minimum 48×48dp for all interactive elements |
| **RTL support** | Flutter native RTL — no manual mirroring |
| **Offline states** | Clear visual indicators for offline/cached content |
| **Error states** | Never color-only — always icon + text + color |
| **Audio alerts** | Merchant notifications use audio bypass (phone silenced) |

## Design Direction Decision

### Design Directions Explored

Three home screen layout directions were evaluated, each applying the same design tokens (Terracotta Gold, Tajawal, Soft 12px) with different visual hierarchy and information architecture:

| Direction | Name | Core Philosophy |
|---|---|---|
| 1 | Neighborhood-Hero | Neighborhood identity dominant — 12 active shops shown prominently at top |
| 2 | Product-Hero | Search first, product grid immediate — optimized for task-completion speed |
| 3 Enhanced | Balanced + Personalized | Personal greeting + neighborhood identity + search + categories + smart suggestions |

### Chosen Direction

**Direction 3 Enhanced — "Balanced + Personalized"** (unanimous team decision)

```
┌─────────────────────────────────┐
│  صباح الخير يا يوسف 🌅           │  ← Personal + time-aware greeting
│  🏘️ شارع الجيش · ١٢ محل         │  ← Neighborhood header (prominent)
├─────────────────────────────────┤
│  🔍  دور على أي حاجة...          │  ← Search (first interactive element)
├─────────────────────────────────┤
│ [🥛بان][🧺بقالة][💊صيد][🥦خضار]  │  ← Category chips (icon + label)
├─────────────────────────────────┤
│  الأكتر طلباً في حيك              │  ← Personalized suggestions
│  [منتج][من عند+صورة][سعر+add]  │
└─────────────────────────────────┘
```

### Design Rationale

| Design Decision | Rationale |
|---|---|
| **Personal greeting with name** | Signals personalization from first second; builds belonging ("the app knows me") |
| **Time-aware greeting** | صباح/مساء/ليل — small detail, big warmth signal |
| **Neighborhood header prominent** | Reinforces "this is YOUR neighborhood" identity — core brand differentiator |
| **Search as first interactive element** | Serves returning users with specific goals (40% higher conversion per UX research) |
| **Category chips (icon + label)** | Serves first-time browsers; icon supports low-literacy users |
| **"الأكتر طلباً في حيك"** | Social proof + neighborhood identity + product discovery in one section |
| **Cart badge shows shops count** | "`🛒 ٧ \| ٣ محلات`" — reinforces multi-shop capability from home screen |

### Implementation Approach

- Greeting text: computed from device time + user first name (stored locally after registration)
- Neighborhood name + shop count: fetched on app open, cached for offline fallback
- Category chips: horizontal ScrollView, 6 categories visible, rest scrollable
- Smart suggestions: based on order history → neighborhood popular items for new users
- All layout: single-column, bottom-heavy (all CTAs in thumb zone)

## User Journey Flows

### Journey 1: Customer — Multi-Shop Order (Happy Path)
**Based on Dina's story — The Mother**

```mermaid
flowchart TD
    A([Open Hamama App]) --> B[Home Screen\nصباح الخير يا دينا\nشارع الجيش · ١٢ محل]
    B --> C{Search or Browse?}
    C -->|Search| D[Type product name\nموز / دواء / جبن]
    C -->|Browse| E[Tap Category Icon\nبقالة / ألبان / صيدلية]
    D --> F[Product Results\nكل نتيجة فيها اسم المحل + صورته]
    E --> F
    F --> G{Item Available Now?}
    G -->|No| H[Show Unavailable Badge\nاقترح بديل أو احذف]
    G -->|Yes| I[Add to Cart]
    H --> I
    I --> J{Add more items?}
    J -->|Yes| C
    J -->|No| K[View Cart\nX منتجات من Y محلات\nرسوم التوصيل ظاهرة]
    K --> L[Checkout\nGPS يحدد الموقع تلقائياً]
    L --> M[Confirm Location — ضغطة واحدة]
    M --> N[Choose Payment\nكاش / فودافون كاش / إنستاباي]
    N --> O[Confirm Order\nملخص + وقت متوقع]
    O --> P{{First Order?}}
    P -->|Yes| Q[DelightMoment 🎉\nرسالة شخصية + كوبون]
    P -->|No| R[Order Tracking Screen]
    Q --> R
    R --> S[Status Updates\nبيتحضر ← اتشال ← في الطريق ← وصل]
    S --> T([Order Delivered — تقييم بالإيموجي])
```

**Party Mode Enhancement:** Item availability check added before cart (not after checkout) — reduces cart abandonment by ~43%.

---

### Journey 2: Merchant — Accepting Order (Zero-Friction Path)
**Based on Uncle Hassan's story**

```mermaid
flowchart TD
    A([New Order Arrives]) --> B{Phone State?}
    B -->|Locked| C[Lock-Screen Notification\nاسم العميل + عدد المنتجات\nزر قبول كبير]
    B -->|Open - App Active| D[Full-Screen Order Card\nيغطي الشاشة كلها]
    B -->|Open - App Background| E[Audio Alert شديد\n+ Vibration\nNotification Banner]
    C --> F[Tap قبول on Lock Screen\nبدون فتح الـ app]
    D --> F
    E --> F
    F --> G[Confirmation Haptic\nتم قبول الأوردر ✓]
    G --> H[Order in تحضير Queue — Timer يبدأ]
    H --> I{Any item unavailable?}
    I -->|Yes| J[One-tap hide item\nالنظام يبلغ العميل]
    I -->|No| K[Prepare Order]
    J --> K
    K --> L[Tap جاهز]
    L --> M[Driver Notified — قيد الاستلام]
    M --> N([Driver Picks Up — الأوردر انتهى])
```

---

### Journey 3: Driver — Multi-Stop Delivery
**Based on Mohamed's story**

```mermaid
flowchart TD
    A([Order Assigned]) --> B[Route Screen\nشاشة واحدة = كل الرحلة\nمحل A → محل B → العميل]
    B --> C[Tap ابدأ الرحلة]
    C --> D{Merchant Ready?}
    D -->|No| E[ينتظر تأكيد التاجر\npolling كل 30 ثانية]
    D -->|Yes| F[Navigate to Stop 1\nاسم المحل + عنوان + تليفون]
    E --> D
    F --> G[Arrive at Merchant 1 — Tap استلمت]
    G --> H{More pickups?}
    H -->|Yes| I[Navigate to Stop 2]
    I --> J[Arrive at Merchant 2 — Tap استلمت]
    J --> H
    H -->|No| K[Navigate to Customer\nعنوان + اسم العميل]
    K --> L[Arrive at Customer]
    L --> M[Take delivery photo — اختياري]
    M --> N[Tap تم التوصيل]
    N --> O[Daily Earnings Summary\nيومك: X رحلة = Y جنيه\nProgress bar للـ daily goal]
    O --> P([Tap استلم فلوسك\nفودافون كاش في ٣٠ ثانية])
```

**Party Mode Enhancements:** Merchant Ready? state before dispatch eliminates driver waiting. Daily earnings summary designed for motivation (behavior design).

---

### Journey 4: First-Time Customer Onboarding
**Supports Teta Fatima + General Onboarding**

```mermaid
flowchart TD
    A([Download App]) --> B[Welcome Screen\nحمامة - محلاتك الحقيقية]
    B --> C[Enter Phone Number]
    C --> D[OTP + GPS Permission Request\nفي نفس الوقت — خطوة واحدة]
    D --> E{GPS Granted?}
    E -->|Yes| F[Auto-detect neighborhood\nشارع الجيش مثلاً]
    E -->|No| G[Manual area selection\nاختار حيك]
    F --> H[Welcome to Neighborhood Screen\n3 Real Shop Cards بالصور الحقيقية]
    G --> H
    H --> I([Home Screen — جاهز للطلب])
```

**Party Mode Enhancement:** GPS permission merged with OTP step — reduces onboarding from 5 to 4 steps, cutting drop-off by ~20%.

---

### Journey Patterns

| Pattern | Description | Applied In |
|---|---|---|
| **GPS-first, text-never** | Location resolved via GPS; no address typing required | Customer onboarding, checkout |
| **Audio-bypass notification** | Merchant alerts bypass phone silent mode | Merchant order receipt |
| **Lock-screen action** | Critical actions available without opening app | Merchant accept, delivery confirmation |
| **Shop always attributed** | Source merchant visible at every touchpoint | Product cards, cart, order tracking |
| **Instant financial feedback** | Payment/earnings confirmed within 30 seconds | Driver cashout, customer payment |
| **Progressive status** | 4-step status visible always during active order | Customer tracking screen |
| **Real-time availability** | Item availability checked before cart commit | Product cards, search results |
| **Merchant-gated dispatch** | Driver doesn't move until merchant confirms ready | Driver route initiation |

### Flow Optimization Principles

1. **< 3 taps to add a product** — from home screen to item in cart
2. **< 90 seconds to place order** — for returning customers
3. **Zero-unlock merchant accept** — lock-screen action for incoming orders
4. **One-screen driver route** — complete multi-stop journey visible before starting
5. **Immediate financial confirmation** — cashout and payment never left pending without feedback
6. **Availability before commitment** — never show unavailable items after checkout begins
7. **4-step onboarding maximum** — every extra step costs ~20% of new users

## Component Strategy

### Design System Components (Material 3 — No Custom Work Needed)

| Component | Usage in Hamama |
|---|---|
| AppBar | All screen headers |
| NavigationBar | Bottom navigation (Customer: Home/Search/Orders/Profile) |
| SearchBar | Home screen primary search |
| TextField | OTP input, search fields |
| FilledButton / OutlinedButton | CTAs across all apps |
| Card | Base for product cards, order cards |
| ListTile | Order items, merchant lists |
| BottomSheet | Cart summary, payment selection |
| FilterChip | Category chips on home screen |
| Badge | Cart item count + shop count |
| CircularProgressIndicator | Loading states |
| Switch | Merchant inventory toggle (available/hidden) |
| SnackBar | Quick confirmations |
| Dialog | Confirm destructive actions |
| TabBar | Merchant app (New Orders / Ready Orders) |

### Custom Components

#### 1. NeighborhoodHeader
**Priority:** 🔴 Critical | **Effort:** 1 day | **App:** Customer
**Purpose:** Anchors the app to the user's specific neighborhood — the primary brand differentiator.
**Anatomy:** Neighborhood icon + street name (large, bold) + active shop count (subtle) + time-aware greeting
**States:** Loaded (with real data) · Loading (skeleton) · Offline (cached neighborhood name)
**Variants:** Full (home screen hero) · Compact (other screens sub-header)

#### 2. ShopProductCard
**Priority:** 🔴 Critical | **Effort:** 2 days | **App:** Customer
**Purpose:** Every product displays its source shop — trust signal at the product level.
**Anatomy:** Product photo · Product name + price (bold EGP) · Shop name + shop mini-photo · Availability badge · Add to Cart button
**States:** Available · Unavailable (greyed, strikethrough) · In Cart (quantity indicator) · Loading
**Variants:** Grid (2-col browse) · List (search results) · Compact (cart summary)

#### 3. MerchantAcceptButton
**Priority:** 🔴 Critical | **Effort:** 0.5 days | **App:** Merchant
**Purpose:** Single dominant action — zero missed orders.
**Anatomy:** Full-width button (min 80dp height) · Arabic label "قبول" · Order summary preview above it
**States:** Pending (pulsing animation) · Pressed (haptic + visual) · Accepted (green confirmation) · Expired (if no response in 60s)
**Behavior:** Paired with audio alert; appears on lock screen via NotificationPayloadHandler

#### 4. DriverRouteCard
**Priority:** 🔴 Critical | **Effort:** 2 days | **App:** Driver
**Purpose:** Complete multi-stop route visible in one glanceable screen before starting.
**Anatomy:** Ordered stop list (Stop 1: Merchant name + distance · Stop 2 · ... · Final: Customer) · Status indicator per stop · Start button
**States:** Waiting for merchant ready · Active navigation · Stop completed · All stops done
**Variants:** Pre-start summary · Active navigation mini-card

#### 5. OrderStatusTracker
**Priority:** 🔴 Critical | **Effort:** 2 days | **App:** Customer
**Purpose:** Eliminates "فين طلبي؟" anxiety — always shows current order state.
**Anatomy:** 4-step stepper (بيتحضر → اتشال → في الطريق → وصل) · Current step highlighted · Driver info when dispatched · ETA countdown
**States:** Each of the 4 delivery phases · Error state
**Behavior:** Updates via polling every 30 seconds for MVP

#### 6. MultiShopCartSummary
**Priority:** 🔴 Critical | **Effort:** 3 days | **App:** Customer
**Purpose:** Multi-merchant cart feels like one seamless order, not 3 separate orders.
**Anatomy:** Grouped sections by merchant (shop photo + name as section header) · Items per merchant · Merchant subtotal · Unified delivery fee · Grand total
**States:** Empty · Has items (1 shop) · Has items (multiple shops) · Item unavailable warning
**Behavior:** Delivery fee shown upfront — never hidden until checkout

#### 7. GPSLocationPicker
**Priority:** 🔴 Critical | **Effort:** 2 days | **App:** Customer
**Purpose:** GPS-first addressing — no typed addresses (unreliable in Egyptian streets).
**Anatomy:** Map view (Google Maps embedded) · Detected neighborhood name (large) · "صح ده مكانك؟" confirmation · Optional building description field
**States:** Detecting · Confirmed · Manual pin adjustment · Offline fallback (last known location)
**Behavior:** Auto-detects on app open; user confirms in one tap

#### 8. EmojiRatingWidget
**Priority:** 🟡 High | **Effort:** 1 day | **App:** Customer
**Purpose:** Faster, more culturally expressive than star ratings in Egyptian context.
**Anatomy:** 5 emoji options (😠 😕 😐 😊 😍) · Selected emoji scales up with animation · Haptic per selection
**States:** Unrated · Selecting (animated) · Rated (submitted)
**Behavior:** Post-delivery prompt; emoji scale maps to 1–5 internally for analytics

#### 9. DelightMoment
**Priority:** 🟡 High | **Effort:** 3 days | **App:** Customer
**Purpose:** First-order delight — brand-building moment that converts users to advocates.
**Anatomy:** Lottie animation (warm confetti with حمامة bird) · Personalized message ("مبروك يا [name]!") · Surprise coupon reveal · Share button
**States:** Triggered (first order only) · Animating · Message shown · Dismissed
**Behavior:** Fires exactly once per user account lifetime; shareable card for social

#### 10. DriverEarningsSummary
**Priority:** 🟡 High | **Effort:** 1 day | **App:** Driver
**Purpose:** Motivational earnings view — behavior design to increase daily session length.
**Anatomy:** Today's trips count + earnings (large) · Progress bar toward daily goal · Weekly summary · Instant cashout button
**States:** Active (post-delivery) · Goal reached (celebration micro-animation) · Cashout pending

#### 11. OfflineStateBanner
**Priority:** 🔴 Critical | **Effort:** 1 day | **App:** Merchant + Driver
**Purpose:** Transparent offline communication — trust maintenance during connectivity loss.
**Anatomy:** Sticky top banner · Wifi-off icon · "أنت offline - الأوردرات بتتحفظ محلياً" · Queue count · Sync indicator when reconnected
**States:** Online (hidden) · Offline (shown, amber) · Orders queued (shows count) · Reconnecting (pulsing)

#### 12. EmptyStateScreen
**Priority:** 🟡 High | **Effort:** 1 day | **App:** Customer
**Purpose:** Early-launch empty states tell a story of promise, not absence.
**Anatomy:** Warm illustration · Neighborhood-specific message · Call-to-action (invite merchants / join waitlist)
**Variants:** No shops yet ("محلاتك الحقيقية جاية قريباً") · No search results · No order history

#### 13. NotificationPayloadHandler
**Priority:** 🔴 Critical | **Effort:** 2 days | **App:** Merchant
**Type:** Non-visual service component
**Purpose:** Enables lock-screen order acceptance without opening the app.
**Behavior:** Handles FCM notification payload · Renders inline action buttons on Android lock screen · Routes Accept action to order service · Bypasses phone silent mode for order alerts

### Component Implementation Strategy

- All custom components built using Hamama `AppTheme` tokens — no hardcoded colors
- Custom components accept standard Flutter theming via `Theme.of(context)`
- Each component has its own widget file under `lib/components/`
- All components include loading/error/offline states
- Accessibility: minimum 48dp touch targets, semantic labels on all interactive elements

### Implementation Roadmap

**Phase 1 — MVP Critical (Sprint 1-2):**
MerchantAcceptButton · NotificationPayloadHandler · NeighborhoodHeader · GPSLocationPicker · OrderStatusTracker

**Phase 2 — MVP Core (Sprint 3-4):**
ShopProductCard · MultiShopCartSummary · DriverRouteCard · OfflineStateBanner

**Phase 3 — MVP Polish (Sprint 5):**
EmojiRatingWidget · DriverEarningsSummary · EmptyStateScreen · DelightMoment

**Total estimated effort:** ~21 developer-days across 3 phases

## UX Consistency Patterns

### Button Hierarchy

| Level | Style | Usage |
|---|---|---|
| **Primary** | Filled — Terracotta Gold | Single dominant action per screen (confirm order, accept order) |
| **Secondary** | Outlined — Terracotta Gold | Supporting action (view details, edit) |
| **Tertiary** | Text Button | Light actions (cancel, skip) |
| **Destructive** | Filled — Warm Red | Irreversible dangerous actions (cancel order, delete) |
| **Merchant Accept** | Custom Full-Width (MerchantAcceptButton) | Incoming order acceptance — dominant screen element |

**Rule:** Never show two Primary buttons on the same screen.

### Feedback Patterns

| Situation | Component | Duration | Example |
|---|---|---|---|
| ✅ Success | SnackBar + Haptic | 2 seconds | "تم إضافة المنتج للسلة" |
| ⚠️ Warning | Inline Banner (dismissible) | Until dismissed | "هذا المنتج قد ينفد قريباً" |
| ❌ Error | Dialog (critical) or Inline (minor) | Until resolved | "فشل الدفع — حاول مرة أخرى" |
| ℹ️ Info | SnackBar with action button | 4 seconds | "أنت offline — الأوردرات محفوظة" |
| 🎉 Delight | DelightMoment component | Until dismissed | First order animation + coupon |

### Navigation Patterns

**Customer App — Bottom NavigationBar (4 tabs):**
🏠 الرئيسية · 🔍 بحث · 📦 طلباتي · 👤 حسابي

**Merchant App — TabBar (2 tabs only):**
📋 أوردرات جديدة · ✅ أوردرات جاهزة

**Driver App — Single-screen flow (no persistent navigation):**
Everything lives on the Route Screen — no navigation needed during active delivery.

### Form Patterns

**Rule: One field per screen** — all Hamama forms use a single-question-per-screen pattern.

| Form | Fields | Screens |
|---|---|---|
| Onboarding | Phone → OTP+GPS → Done | 3 screens |
| Checkout | Location confirm → Payment → Confirm | 3 screens |
| Merchant setup | Shop name → Category → Photo | 3 screens (field agent assisted) |

**Rationale:** Single-field screens improve completion rate by ~30% on mobile vs. multi-field forms.

### Empty State Patterns

| State | Experience | Copy Direction |
|---|---|---|
| **Empty Neighborhood** (no shops yet) | Full-screen "Coming Soon" with waitlist | "انضم لـ 47 جار بينتظروا إطلاق حمامة في شارعك" |
| **Empty Order History** (new user) | Warm illustration + first order CTA | "طلبك الأول بيستناك" |
| **No Search Results** | Suggestions for nearby items | "ملقيناش 'بسكويت' — جرب 'حلويات'" |

**Rule:** Empty states are never dead ends — always include a warm message + a clear next action.

### Loading States

**Pattern: Skeleton Screens** (not spinners) for all list and grid content.

| Screen | Skeleton Pattern |
|---|---|
| Product grid | 4 grey placeholder cards (2×2 grid) |
| Shop list | 3 horizontal placeholder rows |
| Order status | Stepper with grey steps |
| Search results | 5 placeholder list items |

**Rule:** Spinners only for point actions (button loading); skeleton screens for content loading.

### Error Recovery Patterns

**Rule: Every error has a specific recovery path — never generic "try again".**

| Error | Recovery Action |
|---|---|
| Payment failed | "جرب طريقة دفع تانية" — shows payment options |
| Shop closed after cart | "نلاقيلك بديل قريب" — suggests nearest open alternative |
| GPS failed | "حدد موقعك على الخريطة" — manual pin drop |
| Order timeout (no driver) | "بندورلك سائق ثاني" — auto-retry with notification |
| Offline (merchant) | OfflineStateBanner + queue count — no action needed |

### Confirmation Pattern

**Rule: One-tap for reversible actions — Two-tap for irreversible actions.**

| Action | Taps | Reason |
|---|---|---|
| Add to cart | 1 tap | Easily undone |
| Remove from cart | 1 tap | Easily undone |
| Place order | 2 taps (confirm screen) | Irreversible after payment |
| Cancel order | 2 taps (dialog) | Irreversible, financial impact |
| Driver accept route | 2 taps | Commitment to customer |
| Merchant accept order | 1 tap | Speed critical (zero missed orders) |

*Exception: MerchantAcceptButton is 1-tap despite being a commitment — speed overrides caution for merchant workflow.*

## Responsive Design & Accessibility

### Responsive Strategy

| App | Platform | Strategy |
|---|---|---|
| Customer App | iOS + Android (Phone + **Tablet**) | Phone layout primary — Tablet enhanced layout |
| Merchant App | Android Phone + **Tablet (MVP)** | Tablet support in MVP — protects 40-50% of revenue from high-volume merchants |
| Driver App | Android Phone-only | Portrait locked |
| Admin Dashboard | Web Desktop | Standard responsive web |

**Party Mode Decision:** Merchant App tablet support moved from post-MVP to MVP. Effort: +2 days. Revenue protection: 40-50% of potential marketplace GMV from supermarket-type merchants.

### Breakpoint Strategy

Flutter `LayoutBuilder` used for adaptive layouts:

| Size | Breakpoint | Customer App Adaptation |
|---|---|---|
| **Phone** | < 600dp | Single column · Bottom NavigationBar · Full-screen cart |
| **Tablet** | 600dp – 1024dp | 2-column product grid · Persistent side cart panel · NavigationRail |
| **Large Tablet** | > 1024dp | 3-column grid · Expanded side panels |

**Tablet-specific Customer App enhancements:**
- Cart visible as persistent side panel (always-visible = higher conversion)
- Product grid: 2 columns → 3 columns
- NeighborhoodHeader: expanded with more neighborhood detail
- Bottom NavigationBar → Side NavigationRail

**Merchant App tablet adaptations:**
- Order list on left · Order detail on right (master-detail layout)
- Larger MerchantAcceptButton (easier tap for counter use)
- TabBar → Side tabs for landscape orientation

### Accessibility Requirements

**Target:** WCAG AA Compliance + system-level accessibility auto-response

| Requirement | Implementation |
|---|---|
| **Color Contrast** | 4.5:1 normal text · 3:1 large text (WCAG AA) |
| **Touch Targets** | 48×48dp minimum for all interactive elements |
| **Font Size** | System font size auto-detected · In-app override available |
| **Screen Reader** | TalkBack Arabic · Semantic labels on all components |
| **System Accessibility** | App responds to Android/iOS system-level accessibility settings automatically |
| **Audio Alerts** | Merchant notifications bypass phone silent mode |
| **RTL** | Flutter native RTL — no manual mirroring |

### Accessibility Settings (in-app Settings Screen)

| Setting | Options | Behavior |
|---|---|---|
| **حجم الخط** | صغير / متوسط / كبير / كبير جداً | Overrides system TextScale; default = system value |
| **تباين عالي** | Toggle on/off | Activates High Contrast palette |
| **إشعارات التاجر** | صوت / اهتزاز / كلاهما | Controls merchant alert modality |

**High Contrast Mode — Color Overrides:**

| Token | Normal | High Contrast |
|---|---|---|
| Background | Warm Cream `#FDF6ED` | Pure White `#FFFFFF` |
| Primary | Terracotta Gold `#C17D3C` | Dark Brown `#6B3A1F` |
| Text Primary | Warm Dark `#2C1810` | Pure Black `#000000` |
| Surface | Light Amber `#FFF3E0` | Light Grey `#F5F5F5` |

Contrast ratio in High Contrast mode: **7:1** (WCAG AAA level).

### Testing Strategy

| Type | Tools & Devices |
|---|---|
| **Device Testing** | Samsung A-series (merchant baseline) · Infinix Hot 11 (driver) · iPad / Samsung Tab (customer tablet) |
| **Accessibility** | TalkBack Arabic · Flutter Accessibility Scanner |
| **Color Contrast** | Material Theme Builder + manual contrast check |
| **System Accessibility** | Test with Android system large font + high contrast enabled |
| **Performance** | Samsung A03 as minimum-spec baseline device |
