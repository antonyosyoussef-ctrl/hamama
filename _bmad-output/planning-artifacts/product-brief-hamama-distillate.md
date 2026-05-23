---
title: "Product Brief Distillate: Hamama (حمامة)"
type: llm-distillate
source: "product-brief-hamama.md"
created: "2026-04-01"
purpose: "Token-efficient context for downstream PRD creation"
---

# Product Brief Distillate: Hamama

## Product Identity
- App name: Hamama (حمامة) 🐦 — confirmed final name
- Type: Hyper-local multi-category delivery super-app for Egypt
- Owner: Youssef Boshra
- Has development team available
- Target launch: Before Easter 2026 (~1 month timeline — aggressive)

## Revenue Model (All 4 Streams from Day 1 Planning)
- Commission per order: 5-8% from merchants
- Merchant subscriptions: Tiered by volume (Starter 100 EGP/50 orders, Active 200 EGP/200 orders, Star 300 EGP/unlimited)
- Customer subscription: "Hamama Plus" — 99 EGP/month for free unlimited delivery + 10% discount (POST-MVP)
- Local promoted listings: Merchants pay ~50 EGP for featured placement
- Alternative: Commission deducted automatically per order instead of lump payment ("pay from earnings")
- Free 3-month trial for merchants → show them revenue gained → convert

## 10 Target Categories
1. Dairy & Cheese (ألبان وجبن)
2. Grocery (بقالة)
3. Pharmacy (صيدلية)
4. Seeds & Nuts (مقلة لب)
5. Fruits & Vegetables (خضروات وفاكهة)
6. Prepared Meals (وجبات جاهزة)
7. Spices & Herbs (عطارة)
8. Cleaning Supplies (منظفات)
9. Sweets & Cakes (حلويات وجاتوهات)
10. Restaurants - Custom Orders (مطاعم أوردر خاص)
- Review note: Consider launching with 3-4 categories first (grocery + dairy + pharmacy + meals) to reduce complexity

## Core Differentiators
- Unified cart: Multiple shops, one order, one delivery fee, one driver
- Smart batching/routing: Driver picks up from multiple shops in optimal route
- Hyper-local: Your actual neighborhood shops, not chains
- Highest driver cut in market: 80-85% of delivery fees
- Instant driver cashout (not end-of-month)
- In-person merchant onboarding: Field agent visits shop, photos products, trains owner in 5 min
- Simplest merchant interface: 2 buttons only (New Orders / Ready Orders)
- Voice-based inventory for merchants (Arabic): "yogurt is out" → auto-hide product

## MVP Scope Decisions
### IN (v1.0):
- Unified multi-category cart
- Smart multi-stop driver routing
- Cash on delivery + electronic payment (Vodafone Cash, InstaPay)
- Real-time multi-stop order tracking
- Customer app (iOS + Android)
- Merchant app (phone-first, simplified)
- Driver app (clear navigation, minimal UI)
- GPS-based location (no typed addresses)
- Basic referral system
- OTP phone login only
- Admin operations dashboard

### OUT (Post-MVP — Prioritized Ideas from Brainstorming):
- Hamama Plus subscription (Year 1 post-launch)
- Voice ordering for customers
- AI recommendations engine
- Scheduled/recurring orders
- Hamama Pay internal wallet
- Group orders ("order with friends")
- B2B corporate accounts / office catering
- Dark stores (10-min delivery)
- Gamification (points, levels, lucky boxes, leaderboards)
- Live streaming from kitchens
- Recipe-to-cart
- AI prescription scanning
- Chat bot ordering
- Weather-based suggestions
- BNPL (buy now pay later)
- Social feed / stories for merchants

## User Personas (from Brainstorming)
- **أم الأسرة (Mother):** Manages household, needs multiple categories, values convenience and price
- **طالب جامعي (University Student):** Budget-conscious, late-night orders, social features, group ordering
- **تيتا فاطمة (Elderly):** Needs accessibility (large fonts, voice ordering, trusted drivers with 4.9+ rating)
- **ابن في الخارج (Son Abroad):** Orders for parents remotely, pays from abroad
- **محمد الموظف (Office Worker):** Scheduled orders, commute-time ordering, budget tracking
- **الشيف كريم (Home Kitchen Chef):** No physical shop, wants cloud kitchen listing

## Merchant Personas
- **عم حسن (Traditional Grocer):** Low digital literacy, needs phone-first, voice commands, gradual tech adoption
- **سوبر ماركت (Supermarket):** Higher volume, wants analytics and data
- **مطبخ بيتي (Home Kitchen):** No shop, needs cloud kitchen support

## Pricing Strategy Ideas (Captured)
- Unified delivery fee: ~20 EGP for multi-shop order vs 15 EGP × N separate
- Delivery speed tiers: Standard (45 min, free) / Fast (20 min, +10 EGP) / Express (10 min, +20 EGP)
- Off-peak discounts: "Surge Savings" — cheaper during quiet hours
- Shared delivery with neighbors: Split fee when orders go to same building/street
- Student deals section: Meals under 50 EGP, end-of-month specials

## Driver Strategy
- 80-85% of delivery fee (highest in Egyptian market)
- Instant cashout anytime
- Star Driver program: Rating 4.8+ = priority orders + weekly bonus
- Daily/weekly challenges: "Deliver 15 today = 50 EGP bonus"
- Insurance coverage for active drivers
- Career path: Driver → Star Driver → VIP Driver
- Pre-preparation system: Merchant starts preparing when driver accepts

## Growth Strategy Ideas (Captured)
- "500 signups = we launch your neighborhood" — pre-launch demand building
- Neighborhood ambassadors: Most active customer = free orders + special discount code
- 7-day challenge for new users: Different offer each day to build habit
- Social sharing: Share order on Instagram with auto-designed post + friend discount code
- Seasonal packages: Ramadan mode, Eid packages, exam season bundles, match day bundles

## Trust & Safety Ideas (Captured)
- Fresh guarantee: Refund if produce arrives not fresh
- Masked phone numbers (driver can't see customer's real number)
- Verified drivers for elderly orders (4.9+ rating, ID-verified)
- "Silent delivery" mode: Leave at door, no bell/call
- Food photo reviews from real customers (not stock photos)
- Preparation camera: Optional live feed of food being made

## Technical Hints (Captured)
- GPS-first addressing (typed addresses are a nightmare in Egypt)
- OTP-only auth (every registration step = 20% drop-off)
- Emoji-based rating instead of stars (faster, more fun)
- Auto dark mode after sunset
- One-hand mode (all key buttons in bottom half)
- Progressive merchant adoption: Phone first → tablet later
- Smart batching algorithm: Combine 3-4 nearby orders per driver

## Market Context
- Egypt market, starting from ONE neighborhood
- Target: General population ("anyone")
- Competitive edge: Cheaper + faster + better service
- Key competitors: Talabat, Elmenus, Breadfast, Rabbit (q-commerce)
- None offer true multi-category unified cart from local shops

## Open Questions / Risks
- 1-month timeline for 3 apps + backend is extremely aggressive — may need scope reduction
- Chicken-and-egg problem: Need merchants + customers + drivers simultaneously at launch
- 3-month free merchant trial requires runway with no merchant revenue
- Which neighborhood to launch in? (Not yet decided)
- Driver fleet: Own fleet vs gig workers vs hybrid?
- Legal/regulatory: Pharmacy delivery regulations in Egypt?
- Cold chain: How to handle dairy/produce freshness during delivery?

## Rejected / Deferred Approaches
- Starting with chains/franchises — explicitly chose LOCAL shops first
- Complex merchant dashboards — chose "2 buttons" simplicity
- Star-based ratings — chose emoji-based for speed/fun
- Typed addresses — chose GPS-only
- Email/social login — chose OTP phone only
