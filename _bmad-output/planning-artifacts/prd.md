---
stepsCompleted:
  - step-01-init
  - step-02-discovery
  - step-02b-vision
  - step-02c-executive-summary
  - step-03-success
  - step-04-journeys
  - step-05-domain
  - step-06-innovation
  - step-07-project-type
  - step-08-scoping
  - step-09-functional
  - step-10-nonfunctional
  - step-11-polish
inputDocuments:
  - _bmad-output/planning-artifacts/product-brief-hamama.md
  - _bmad-output/planning-artifacts/product-brief-hamama-distillate.md
  - _bmad-output/planning-artifacts/research/domain-egypt-delivery-hamama-research-2026-04-01.md
  - _bmad-output/planning-artifacts/research/market-egypt-delivery-hamama-research-2026-04-01.md
  - _bmad-output/planning-artifacts/research/technical-hamama-tech-stack-research-2026-04-01.md
  - _bmad-output/brainstorming/brainstorming-session-2026-04-01-17-05.md
workflowType: 'prd'
classification:
  projectType: mobile_app
  subType: multi-sided-marketplace
  domain: hyper-local delivery & local commerce
  complexity: high
  projectContext: greenfield
  complexityReasons:
    - Three distinct UX paradigms (customer / merchant / driver)
    - Multi-sided marketplace with chicken-and-egg dynamics
    - Real-time multi-stop routing algorithm
    - Trust & safety as core requirement (not optional)
    - Aggressive 1-month timeline with 3 apps + backend

elicitationInsights:
  resolvedDecisions:
    - id: D1
      topic: International payments
      decision: Post-MVP
      rationale: Workaround available via InstaPay transfer; not a blocker for launch
    - id: D2
      topic: Offline resilience for merchant app
      decision: Day 1 Must-Have
      rationale: Connectivity issues common; merchant needs order queue + audio alert even offline
    - id: D3
      topic: Audio/voice notifications for merchant
      decision: Day 1 Must-Have
      rationale: Merchants work physically and cannot watch screen; audio + vibration required
    - id: D4
      topic: Scheduled delivery
      decision: Post-MVP (Q2 fast-follow)
      rationale: Retention feature, not acquisition; workaround is manual re-order
    - id: D5
      topic: Group orders
      decision: Post-MVP (Q2)
      rationale: Retention/engagement feature for Gen Z; not a launch blocker
    - id: D6
      topic: Failed delivery policy
      decision: Must be documented in PRD scoping
      rationale: Customer trust risk if policy unclear (who pays if delivery fails?)
    - id: D7
      topic: Real-time GPS map for customers
      decision: Post-MVP (v1.1)
      rationale: Status updates (preparing → picked up → delivered) sufficient for MVP

  firstPrincipleBreakthroughs:
    - insight: Cart-first UX (product-first, not shop-first)
      impact: Core UX differentiator — customer orders products, algorithm picks nearest merchant
      status: Must be reflected in PRD functional requirements
    - insight: Hamama is a merchant distribution platform, not a delivery company
      impact: Merchant subscription = primary revenue; delivery is the product
      status: Must be reflected in revenue model section
    - insight: Launch on one commercial street before full neighborhood
      impact: Reduces cold-start risk; cheaper and faster to validate model
      status: Recommended go-to-market prerequisite
    - insight: Default inventory = available; merchant hides out-of-stock items
      impact: Eliminates merchant inventory management burden
      status: Core merchant UX principle

  goToMarketPrerequisites:
    - Minimum 3 launch categories (grocery + pharmacy + produce)
    - Minimum viable merchant density per launch zone (TBD — recommend 5-8 merchants on one street)
    - Field agent team (minimum 3-4 agents) for merchant onboarding
    - Driver pool with verified instant cashout before first public order
    - Define and publish failed delivery policy before launch

  riskRegister:
    - risk: Cold start — insufficient merchant/driver/customer density at launch
      likelihood: high
      severity: critical
      mitigation: Define minimum viable density metrics; launch on one street first
    - risk: Merchant onboarding failure due to digital literacy gap
      likelihood: high
      severity: critical
      mitigation: Field agents mandatory; offline-capable merchant interface; WhatsApp fallback for v1
    - risk: Timeline pressure leading to technical debt and UX failures
      likelihood: medium
      severity: critical
      mitigation: Cross-platform (Flutter) or reduce to customer app + merchant WhatsApp for MVP
    - risk: Competitor response (Talabat price war in launch neighborhood)
      likelihood: medium
      severity: high
      mitigation: Merchant exclusivity (local shops not on Talabat); deepen local relationships
    - risk: Payment integration instability (Vodafone Cash / InstaPay)
      likelihood: medium
      severity: high
      mitigation: Extensive sandbox testing; cash-on-delivery as primary fallback

  openQuestions:
    - Driver minimum earnings guarantee — is there one? What is it?
    - Break-even model — how many neighborhoods, how many paying merchants?
    - Flutter vs native — final tech stack decision (impacts timeline significantly)
    - Launch street/zone selection — which specific area in which city?
    - Driver fleet model — own fleet vs gig workers vs hybrid?
    - Out-of-stock handling: if one item unavailable, does full order proceed or cancel?
    - Exit strategy: community-owned long-term vs acquisition target?

visionInsights:
  coreVisionStatement: >
    Hamama digitizes the trust and familiarity that already exists in every Egyptian
    neighborhood — turning it into easy, unified, warm commerce. Same shops, same people,
    just easier.
  tagline: "نفس محلاتك، نفس ناسك، بس أسهل"
  coreTruth: >
    Hamama does not create trust — it digitizes trust that already exists.
    Local merchants are known, familiar, and trusted. Hamama provides the infrastructure
    to make that trust actionable as digital commerce.
  differentiators:
    - vs Talabat: Real local shops, not chains — known faces, not anonymous brands
    - vs WhatsApp ordering: Aggregated multi-merchant cart + unified payment + single delivery
    - vs all competitors: Cart-first UX — customer orders products, not shops
  valueProps:
    customer: >
      Order from all your real neighborhood shops in one cart, one delivery,
      without thinking about logistics — with a warm personal touch from the first order.
    merchant: >
      Digital existence + new customers + more revenue — without learning anything new.
      Hamama is your digital storefront to the neighborhood around you.
    driver: >
      Highest delivery cut in Egypt (80-85%), instant cashout, and a clear career path
      from driver to Star Driver to VIP Driver.
  scopeAmbition: >
    Start hyper-local (one commercial street), prove the model, build the playbook,
    then scale neighborhood by neighborhood. Long-term ambition: every Egyptian
    neighborhood has its own Hamama-powered local marketplace.
  firstOrderDelightMoment: >
    Every first order includes a digital surprise (coupon or personalized message)
    + a feedback prompt. This is both a brand-building moment and a system smoke test.
    Warmth must be scalable — digital, not physical gifts.
  doubleLoyaltyLoop: >
    Customer loyalty: app connects them to their trusted local shops.
    Merchant loyalty: app brings them new customers they couldn't reach before.
    Both sides face high switching costs — this is the real competitive moat.

  criticalPath:
    - step: Select first launch street (not neighborhood)
      priority: critical
      timing: Before any development begins
      criteria: High merchant density + residential density within 500m-1km radius
    - step: Sign 8-10 merchants with exclusivity agreements
      priority: critical
      timing: Before launch
      note: Merchant buy-in is existential — Vision fails without them
    - step: Build waitlist campaign "500 signups = we launch your street"
      priority: critical
      timing: Before launch
      note: Solves cold start; creates demand-side commitment before supply is ready
    - step: Hire first field agent
      priority: critical
      timing: Now — most important hire before developers
    - step: Define neighborhood graduation metrics
      priority: high
      timing: Before launch
      metrics: 50+ active merchants, 500+ repeat customers, driver earnings > 400 EGP/day

  neighborhoodPlaybook:
    description: >
      The "Hamama Launch Playbook" — repeatable steps for each new neighborhood.
      Must be discovered and documented during first neighborhood launch.
    steps:
      - Field agent signs 8 merchants on one commercial street
      - 200 residential invitations to surrounding buildings
      - First 100 orders = free delivery (demand seeding)
      - 30-day measurement of merchant retention + customer repeat rate
      - If metrics pass graduation threshold → expand within same neighborhood
      - Document learnings → update playbook → replicate in next neighborhood
---

# Product Requirements Document - Hamama (حمامة)

**Author:** Youssef Boshra
**Date:** 2026-04-01

---

## Executive Summary

Hamama (حمامة) is a hyper-local multi-sided marketplace that digitizes the trust and familiarity already embedded in Egyptian neighborhoods — enabling customers to order from their actual local shops (grocery, pharmacy, produce, dairy, meals, and more) through a single unified cart, one delivery, and one payment. Hamama replaces fragmented, manual neighborhood commerce (phone calls, WhatsApp orders, physical trips to multiple shops) with a seamless digital experience that preserves the warmth and personal relationships of the original.

**Target Users:** Three distinct participant types — customers (urban Egyptian households seeking convenience from trusted local sources), merchants (small independent local shop owners seeking digital reach and revenue growth without technical complexity), and drivers (gig workers seeking the highest delivery cut in the Egyptian market with instant cashout).

**Problem Being Solved:** Egypt's local neighborhood economy is rich with trusted merchants but entirely disconnected from digital commerce. Existing platforms (Talabat, Elmenus, Rabbit) serve chains and dark stores — not عم حسن's corner grocery or the local pharmacy. Customers who want to shop locally have no unified option: they either make multiple trips, call each shop separately, or settle for chain delivery apps that lack local variety. Hamama closes this gap.

**Core Insight:** The trust and familiarity of local neighborhood commerce already exists — Hamama provides the infrastructure to make it digitally accessible, without breaking it.

---

### What Makes This Special

**1. Unified Multi-Merchant Cart (Cart-First UX)**
Customers search for *products*, not shops. Hamama's algorithm selects the nearest available merchant — customers never need to know or choose which shop fulfills each item. This eliminates the mental overhead of multi-shop coordination and is unavailable on any competing platform in Egypt.

**2. Real Local Shops — Not Chains**
Hamama exclusively onboards independent neighborhood merchants — the baker, grocer, pharmacist, and dairy seller that customers already know by name. This creates authentic variety unavailable on chain-focused competitors and builds a defensible moat through exclusive merchant relationships.

**3. Highest Driver Economics in Egypt**
Drivers receive 80–85% of delivery fees with instant cashout — significantly above market standard. This enables strong driver supply, high service quality, and low driver churn, which directly supports delivery reliability for customers and merchants.

**4. Merchant-First Simplicity**
The merchant interface is designed for zero digital literacy: two buttons (New Orders / Ready Orders), audio alerts, offline order queuing, and in-person onboarding by a field agent. Default inventory state is "available" — merchants only act when items run out.

**5. Double Loyalty Loop (The Real Moat)**
Customers become loyal because Hamama connects them to shops they already trust. Merchants become loyal because Hamama brings them customers they couldn't reach digitally before. Both sides face high switching costs — this network effect deepens with every order.

**6. First Order Delight Moment**
Every new customer's first order includes a personalized digital message + discount coupon. This brand-building moment converts users into advocates and simultaneously validates end-to-end system integrity.

---

## Project Classification

| Attribute | Value |
|---|---|
| **Project Type** | Mobile Application — Multi-sided Marketplace |
| **Platforms** | iOS + Android (cross-platform, Flutter recommended) |
| **Domain** | Hyper-local delivery & neighborhood commerce |
| **Complexity** | High |
| **Project Context** | Greenfield |
| **Apps in Scope** | Customer app · Merchant app · Driver app · Admin dashboard |
| **Geography** | Egypt — single neighborhood launch, city-agnostic playbook |

**Complexity Drivers:**
- Three distinct UX paradigms with different user mental models (order / fulfill / deliver)
- Multi-sided marketplace cold-start dynamics (merchants + drivers + customers must exist simultaneously)
- Real-time multi-stop driver routing and order batching
- Trust & safety requirements embedded in core UX (not optional layer)
- Aggressive initial timeline with multiple apps and third-party payment integrations

---

## Success Criteria

### User Success

A customer is considered successfully retained when they place a repeat order within 8 weeks of their first order. The primary user success signal is habit formation — Hamama becomes the default way a household shops from its neighborhood, not a one-time utility.

**Customer Success Indicators:**
- Customer places 2+ orders within first 60 days → considered "activated"
- Customer orders from 2+ categories in a single cart → validates unified cart value proposition
- Customer shares or refers at least 1 person within first month → indicates delight, not just satisfaction
- Customer rates order 4+ stars → validates end-to-end experience quality

**Merchant Success Indicators:**
- Merchant receives and fulfills first 10 orders without field agent assistance → validates simplicity of interface
- Merchant converts from free trial to paid subscription → validates willingness to pay
- Merchant reports measurable increase in revenue within 90 days → validates core merchant value prop

**Driver Success Indicators:**
- Driver completes 10+ deliveries in first week → validates earnings potential
- Driver earns 400+ EGP/day consistently → validates highest-cut-in-market promise
- Driver cashout works on first attempt → validates instant cashout feature

---

### Business Success

**6-Month Targets (from first public launch):**

| Metric | Target | Rationale |
|---|---|---|
| Monthly orders | **1,000 orders/month** | Validates demand in launch zone |
| Active merchants | **500 merchants** | Critical mass for category coverage |
| Active drivers | **50 drivers** | Sufficient for 1,000 orders/month at ~20 orders/driver |
| Customer repeat rate | **40%+ within 60 days** | Habit formation benchmark |
| Merchant trial-to-paid conversion | **30%+ after 3-month trial** | Revenue sustainability signal |
| Neighborhoods live | **2-3 neighborhoods** | Proves playbook is repeatable |
| App store rating | **4.5+ stars** | Trust and quality signal |

**Revenue Milestones:**
- Month 3: First paying merchant subscriptions (post free-trial)
- Month 6: Commission + subscription revenue covers operational costs in launch zone
- Month 12: Positive unit economics per neighborhood before expanding further

---

### Technical Success

- Order placement to driver acceptance: **< 60 seconds**
- End-to-end delivery time: **< 45 minutes** for standard orders
- App crash rate: **< 0.5%** of sessions
- Payment success rate: **> 95%** of attempts (Vodafone Cash / InstaPay / cash)
- Merchant app offline resilience: order queue preserved for **up to 2 hours** without connectivity (NFR-03.2)
- System uptime: **99.5%** during operating hours
- Driver location update latency: **< 5 seconds** for order status updates

---

### Measurable Outcomes

The single most important metric for Hamama's first 6 months:

> **"1,000 orders/month with 40%+ customer repeat rate — achieved in a single neighborhood — within 6 months of launch."**

This metric proves: demand exists, the model works, customers come back, and the playbook is ready to replicate.

---

## Product Scope

### MVP — Minimum Viable Product (Launch Day)

**Customer App:**
- OTP phone login
- Product-first browsing (cart-first UX — search products, not shops)
- Multi-merchant unified cart
- Cash on delivery + Vodafone Cash + InstaPay
- Order status updates (preparing → picked up → delivered)
- Basic referral system
- GPS-based location (no typed addresses)
- Emoji-based rating after delivery
- First-order delight: personalized digital message + discount coupon

**Merchant App:**
- OTP login
- Two-button interface: New Orders / Ready Orders
- Audio alert + vibration for new orders
- Offline order queue (up to 2 hours without connectivity)
- Default inventory = available; one-tap hide for out-of-stock items
- In-app field agent onboarding flow

**Driver App:**
- OTP login
- Incoming order accept/reject
- Multi-stop route guidance (rule-based routing v1 — not ML)
- Order pickup confirmation per merchant
- Delivery confirmation with photo
- Instant cashout request

**Admin Dashboard:**
- Order monitoring and management
- Merchant onboarding approval
- Driver management and payouts
- Basic operations reporting

---

### Growth Features — Post-MVP (Q2–Q3 2026)

- Real-time GPS map for customers (v1.1)
- Scheduled/recurring orders
- Group orders (order with friends)
- International payment support (Visa/Mastercard)
- Hamama Plus subscription (99 EGP/month — free unlimited delivery)
- AI-powered smart recommendations
- Merchant analytics dashboard
- Driver earnings gamification (challenges + bonuses)

---

### Vision — Future (2027+)

- Hamama Neighborhood Playbook deployed across 50+ neighborhoods in 5 Egyptian cities
- Dark store / Hamama-owned micro-fulfillment centers for fastest categories
- Hamama Pay — internal wallet
- B2B corporate catering accounts
- Voice ordering in Arabic
- Recipe-to-cart feature
- Live kitchen streaming

---

## User Journeys

---

### Journey 1: Dina — The Mother (Primary Customer — Happy Path)

**Persona:** Dina, 35, married with 3 children, Al-Maadi. Works part-time from home. Every Thursday is "shopping day" — she takes all 3 kids to buy milk from Uncle Saber, vegetables from the street cart, medicine from the pharmacy, and returns exhausted 2 hours later.

**Opening Scene:**
10am, Wednesday. The fridge is empty, kids are hungry. Dina opens Talabat — only McDonald's and Pizza Hut. Not what she needs. She tries calling Uncle Saber on WhatsApp — line busy. She gives up.

**Rising Action:**
A friend sends her a Hamama invite. She opens the app — first thing she sees: "Fresh milk, white cheese, yogurt." Not a chain — it's Uncle Saber himself. She searches "bananas" — the app selects the street cart on her block. Then "children's Panadol" — the local pharmacy. All in one cart.

**Climax:**
3 items from 3 different shops — one delivery fee: 22 EGP. Instead of 3 trips. She taps "Confirm Order" — notification arrives: *"Your order is at Uncle Saber's, the produce cart, and Al-Nour Pharmacy. Your driver will pick up from all three in one trip."*

**Resolution:**
38 minutes later, the driver knocks. Everything correct. App message: *"First order congratulations! Here's a 15 EGP coupon for your next order — from Dina and the whole Hamama team."* She smiles. Next Thursday — she opens Hamama before she even gets out of bed.

**Requirements Revealed:** Unified multi-merchant cart · GPS auto-location · Order status notifications · First-order digital delight · Repeat order habit loop

---

### Journey 2: Kareem — The Student (Primary Customer — Late Night Edge Case)

**Persona:** Kareem, 21, engineering student, sharing a room with two friends in Nasr City. Tight budget. Orders food at 1am during exam season.

**Opening Scene:**
1:15am. Kareem and his roommates Omar and Mahmoud are studying. Starving. Talabat shows 25 EGP delivery fee on a 45 EGP meal. More expensive than the food itself.

**Rising Action:**
Kareem opens Hamama — finds "prepared meals" from Om Ibrahim's kitchen on their street. 3 meals for 120 EGP + 20 EGP delivery. Cheaper. He orders for all three. Payment via Vodafone Cash — done in 10 seconds.

**Climax:**
Driver arrives in 35 minutes. Kareem rates it 😍. He messages the group chat: *"There's an app called Hamama — cheaper and from real local places."* Within 30 minutes, 4 friends download it.

**Resolution:**
Kareem becomes Hamama's unofficial campus ambassador. Every time someone asks about food — he recommends Hamama. The referral system logs 4 new users from him in the first week.

**Requirements Revealed:** Affordable delivery fee visibility · Vodafone Cash payment · Emoji rating system · Referral/sharing mechanism · Late-night operating hours for partner kitchens

---

### Journey 3: Teta Fatima — Elderly Customer (Accessibility Edge Case)

**Persona:** Fatima, 68, lives with her son in Shubra. Mobility is difficult. Her daughter in Alexandria worries about her. She loves buying from Uncle Mamdouh the grocer — she's known him for 20 years.

**Opening Scene:**
Fatima has knee pain. She needs medicine from the pharmacy and milk from Uncle Mamdouh. Her daughter set up the app on her phone.

**Rising Action:**
The app opens. Large font. Clear photos. Her daughter helped her order: milk + cheese + blood pressure medication. When the driver was near, a loud audio notification played. Fatima opened the door — the driver said: *"Good morning, Aunt Fatima — order from Uncle Mamdouh and the pharmacy."*

**Climax:**
Fatima saw Uncle Mamdouh's name on the app — she felt she was dealing with someone she knows, not an anonymous company. The driver had a 4.9 rating and his photo appeared before arrival — Fatima felt safe.

**Resolution:**
Her daughter in Alexandria now orders for her mother weekly via Hamama. Fatima tells neighbors: *"There's someone who brings from Uncle Mamdouh — you just do it on the phone."*

**Requirements Revealed:** Large font / accessibility UI · Driver photo + rating visible before arrival · Audio notification for delivery · Trusted driver verification badge · Remote ordering (family member orders for another address)

---

### Journey 4: Uncle Hassan — The Grocer (Merchant Onboarding)

**Persona:** Hassan, 52, has run his grocery shop for 20 years on Gomhoreya Street. Old Android phone. Uses only WhatsApp and calls. Learned to read and write with difficulty.

**Opening Scene:**
Sara (the field agent) walks into his shop. She tells him: *"I'm from Hamama — I'll bring you new customers from this neighborhood for free for 3 months."* Uncle Hassan is skeptical: *"How much?"* — She says: *"Zero."*

**Rising Action:**
Sara photographs his products on her phone. Enters prices. In 45 minutes, Uncle Hassan's shop is live on Hamama. She teaches him one thing only: *"When you hear the notification sound — press the green button. When the order is ready — press the blue button."* He practices 3 times. He gets it.

**Climax:**
Three days later, his first notification arrives. He's startled. Presses green. Sees the order: milk + cheese + yogurt. Prepares in 5 minutes. Presses blue. 20 minutes later — driver picks up the order. Uncle Hassan calls Sara: *"A customer came I've never seen in the neighborhood — who is this?"* Sara says: *"That's your neighbor in the building behind you — they didn't know you existed."*

**Resolution:**
After one month, Uncle Hassan processes 8–12 orders daily on Hamama alongside his regular walk-in customers. By month three — Sara asks him to subscribe. He asks: *"How much?"* — She says: *"200 EGP if you do over 200 orders."* He laughs: *"I do more than that."*

**Requirements Revealed:** Field agent onboarding flow · Two-button merchant interface · Audio notification for new orders · Offline order queue · Default available inventory · Merchant earnings visibility · Subscription conversion flow

---

### Journey 5: Mohamed — The Driver (Driver Onboarding & First Shift)

**Persona:** Mohamed, 28, motorcycle delivery worker currently with Talabat. Gets only 60% of delivery fee, cashout every 2 weeks.

**Opening Scene:**
A gig-economy friend tells him: *"There's a new platform giving 80% and instant cashout."* Mohamed doesn't believe it — that's not possible. But he tries a trial day.

**Rising Action:**
He downloads the app. Identity and motorcycle verified same day. App activates. First order arrives — from two shops. The app shows: *"Go to Uncle Mamdouh first — your route passes the pharmacy — then deliver."* Clear route. 2 stops. Done in 28 minutes.

**Climax:**
Delivery fee was 20 EGP. His cut: 16 EGP. He taps "Receive your money" — 16 EGP arrives on Vodafone Cash in 30 seconds. Mohamed can't believe it. His Talabat cashout used to take 12 days.

**Resolution:**
In his first week, Mohamed completes 95 deliveries. Earnings: 1,520 EGP. Higher than any week with Talabat. He messages his gig-worker friends: *"Leave Talabat."*

**Requirements Revealed:** Fast driver verification flow · Multi-stop route display · Per-merchant pickup confirmation · Instant cashout to Vodafone Cash · Earnings dashboard · Driver referral mechanism

---

### Journey 6: Ahmed — Son Abroad (Remote Ordering)

**Persona:** Ahmed, 28, engineer in Saudi Arabia. His family is in Shubra. Every month he transfers money for his mother to buy groceries. But she forgets or struggles to manage.

**Opening Scene:**
Ahmed is worried about his mother. She messages him: the fridge is empty. He can't go in person. Talabat has no decent delivery to Shubra. Uncle Mamdouh on WhatsApp — no answer.

**Rising Action:**
His sister in Cairo tells him about Hamama. He opens the app from Saudi Arabia. Selects his mother's address. Finds shops in her neighborhood. Orders a full weekly shop: meat, milk, rice, pasta, blood pressure medication. Pays with his Saudi Visa card.

**Climax:**
His mother calls: *"Ahmed — there's someone at the door saying it's an order from you!"* Ahmed watches the order status from Saudi Arabia — *"Out for delivery."* 40 minutes later: *"Delivered."* He calls his mother again. She says: *"Everything arrived — and there was a message with your name on it."*

**Resolution:**
Ahmed now orders for his family every week from Saudi Arabia. This journey flags a conflict with Decision D1 (International payments post-MVP) — the use case is strong enough to reconsider timeline.

**Requirements Revealed:** Remote address ordering · International card payment *(flags reconsideration of D1)* · Cross-device order tracking · Delivery notification to recipient

---

### Journey 7: Sara — Field Operations Manager (Internal Admin)

**Persona:** Sara, 26, manages the field agents team. Responsible for merchant onboarding and ensuring quality launch readiness per neighborhood.

**Opening Scene:**
Sara has one goal: onboard 8 merchants on Gomhoreya Street before launch day. She has 3 days.

**Rising Action:**
She opens the admin dashboard. She sees every merchant: who has completed onboarding, who is missing photos, who needs follow-up. She assigns tasks to field agents. Each agent checks in after every visit.

**Climax:**
Day before launch — 7 of 8 merchants are ready. Sara visits the eighth herself at 5pm. In 30 minutes — his shop is live.

**Resolution:**
Launch day: 8 shops live, 127 customers from the waitlist open the app. First order arrives at 9:02am. Sara watches it in real-time on the dashboard. She smiles.

**Requirements Revealed:** Admin dashboard with merchant onboarding status · Field agent task assignment · Real-time order monitoring · Merchant approval workflow · Launch readiness checklist per neighborhood

---

### Journey Requirements Summary

| Journey | Core Capabilities Required |
|---|---|
| Dina — Mother | Unified cart · GPS · Notifications · First-order delight |
| Kareem — Student | Affordable fee display · Mobile payments · Referral system |
| Teta Fatima | Accessibility UI · Driver ID · Remote ordering |
| Uncle Hassan — Merchant | 2-button UI · Audio alerts · Offline queue · Subscription flow |
| Mohamed — Driver | Verification · Multi-stop routing · Instant cashout |
| Ahmed — Abroad | Remote address ordering · International payments *(reconsider D1)* |
| Sara — Operations | Admin dashboard · Merchant onboarding · Real-time monitoring |

---

## Domain-Specific Requirements

### Compliance & Regulatory

**Payment & Financial Compliance (CBE — Central Bank of Egypt):**
- All electronic payment processing must comply with CBE regulations for e-commerce and digital payments
- Vodafone Cash and InstaPay integrations require CBE-approved payment gateway intermediary
- Cash on delivery remains primary payment method — no CBE license required for cash handling by drivers
- Payment gateway partner: **TBD** — recommended options: Paymob, Accept (by Paymob), Fawry B2B, or Kashier
- Driver instant cashout via Vodafone Cash API requires Vodafone Cash Business partnership agreement

**Pharmacy Delivery (Egyptian Drug Authority — EDA):**
- MVP scope: **OTC (over-the-counter) medications only** — no prescription drugs
- Prescription drug delivery requires EDA licensing and pharmacist oversight — explicitly excluded from MVP
- Pharmacy partners must hold valid Egyptian pharmacy operating license
- Product catalog for pharmacies must clearly distinguish OTC from prescription items
- Hamama bears no medical liability — pharmacist partner is the licensed entity

**Data Protection (Egyptian Personal Data Protection Law No. 151 of 2020):**
- User consent required for collection of: phone number, GPS location, payment data, order history
- Data must be stored on servers within Egypt or with CBE/ITIDA-approved cross-border transfer agreements
- Users have right to data deletion — must be supported in platform
- Privacy policy in Arabic required at registration
- Legal entity registration and data protection officer (DPO) appointment: **TBD — pre-launch requirement**

---

### Technical Constraints

**Network & Device Performance:**
- App must perform acceptably on 3G networks (prevalent in Egyptian neighborhoods)
- UI must load core screens in < 3 seconds on 3G
- Support Android 8.0+ (covers ~90% of Egyptian Android users)
- Support iOS 14+ (covers ~95% of Egyptian iPhone users)
- App size must remain < 30MB to reduce download friction on limited data plans
- Images must be compressed and lazy-loaded — many Egyptian users have limited mobile data

**Offline Resilience:**
- Merchant app: order queue preserved locally for up to 2 hours without connectivity
- Driver app: last known route cached for navigation during brief connectivity loss
- Customer app: graceful degradation message if no connection (not a crash)

**GPS & Addressing:**
- Egypt has inconsistent formal addressing — GPS coordinates are the source of truth
- No typed-address dependency in core order flow
- Plus Codes (Google Open Location Code) as fallback for areas with no formal address
- Driver navigation via Google Maps API or Apple Maps (deep link, not embedded)

**Real-Time Requirements:**
- Order status updates: < 5 seconds latency
- Driver location update to customer: < 10 seconds latency (status-based, not map-based in MVP)
- Merchant order notification: < 3 seconds from order placement to merchant alert

---

### Integration Requirements

| System | Purpose | Priority |
|---|---|---|
| Vodafone Cash API | Customer payment + driver instant cashout | Day 1 |
| InstaPay | Customer payment alternative | Day 1 |
| Payment Gateway (TBD) | Card processing intermediary for Vodafone Cash/InstaPay | Day 1 |
| Google Maps / Apple Maps | Driver navigation deep-link | Day 1 |
| Firebase / OneSignal | Push notifications (order status, merchant alerts) | Day 1 |
| SMS Gateway (Twilio / local) | OTP authentication | Day 1 |
| Vodafone Cash Business API | Driver cashout automation | Day 1 |
| Google Analytics / Mixpanel | User behavior tracking | Day 1 |
| International Card Gateway | Visa/Mastercard (diaspora use case) | Post-MVP |

---

### Domain-Specific Risk Mitigations

| Risk | Mitigation |
|---|---|
| CBE payment compliance gap | Engage Paymob or Fawry as licensed intermediary before launch |
| Pharmacy liability | OTC-only MVP; clear legal disclaimer; pharmacy partner holds license |
| Data privacy violation | Privacy policy in Arabic; consent flow at registration; legal entity registered before launch |
| 3G performance degradation | Performance testing on throttled 3G required before launch |
| GPS inaccuracy in dense neighborhoods | Allow customer to manually adjust pin after GPS auto-detect |
| Driver cash handling risk | Define maximum cash on delivery threshold per order (e.g., 500 EGP cap) |

---

## Innovation & Novel Patterns

### Detected Innovation Areas

**Innovation 1: Cart-First UX — Product Discovery Without Shop Selection**

Hamama inverts the standard marketplace mental model. All existing delivery platforms in Egypt (Talabat, Elmenus, Rabbit) require the customer to select a restaurant or store first, then browse that store's catalog. Hamama eliminates this step entirely: customers search for *products*, and the platform's algorithm automatically selects the nearest available merchant that carries each item.

This is the first implementation of product-first, shop-agnostic ordering for local neighborhood commerce in Egypt. The closest parallel is how Google Shopping aggregates products across retailers — applied to hyperlocal physical merchants.

*Validation approach:* A/B test cart-first vs shop-first browsing in the first 30 days. Measure: time-to-order-placement, cart abandonment rate, average cart size, and customer satisfaction score.

*Fallback:* If customers feel uncomfortable not knowing which shop they're ordering from, surface merchant name + rating at cart review stage — maintaining simplicity while adding transparency.

---

**Innovation 2: Multi-Merchant Smart Batching — Single Driver, Multiple Pickups, One Delivery**

Traditional delivery apps assign one driver per one restaurant/store per order. Hamama's routing engine assigns one driver to pick up from multiple merchants in a single trip, delivering everything to the customer at once.

The v1 routing algorithm is rule-based (proximity + estimated prep time per merchant), designed to be simple, fast, and deterministic. Unlike Uber Eats' batch delivery (multiple customers, one restaurant), Hamama inverts this: one customer, multiple merchants.

Key technical challenge: coordinating merchant prep times so the driver arrives at each merchant when the order is ready — minimizing driver wait time and maximizing freshness.

*Validation approach:* Track driver wait time per merchant stop. Target: < 4 minutes average wait per stop.

*Fallback:* If multi-stop routing proves too complex for v1, launch with maximum 2 merchant stops per order and expand incrementally.

---

**Innovation 3: Trust Digitization — Formalizing Existing Neighborhood Trust**

Hamama does not attempt to build new trust between strangers (as Amazon or Talabat must do). Instead, it digitizes and formalizes trust relationships that already exist in Egyptian neighborhoods — between residents and the grocer, pharmacist, and produce seller they have known for years.

This manifests in concrete product decisions:
- Merchant's real name and face visible in-app (not a brand logo)
- Driver name and photo shown before arrival
- "Uncle Mamdouh" appears in the order — not "Partner Store #4471"
- First-order delight message reinforces personal connection

*Validation approach:* Post-delivery survey: "Did this feel like ordering from your own neighborhood?" — target 80%+ positive response in first month.

---

### Market Context & Competitive Landscape

No direct competitor in Egypt currently offers:
- Multi-merchant unified cart from independent local shops
- Cart-first product browsing (all competitors are shop-first)
- Single-trip multi-stop driver routing for neighborhood commerce

Closest global analogues:
- **Dunzo (India):** Multi-category hyperlocal delivery — acquired by Reliance. Validates the model but was shop-first.
- **Grab (SEA):** Super-app with hyperlocal commerce — validates multi-sided marketplace at scale.
- **Jiffy / Gorillas (Europe):** Speed-focused, but uses dark stores — not real local merchants.

Hamama's unique position: the only platform combining real local merchants + unified multi-merchant cart + trust-first UX in Egypt.

---

### Validation Approach

| Innovation | Key Metric | Target | Timeline |
|---|---|---|---|
| Cart-first UX | Time-to-order vs shop-first | 20% faster | Day 30 |
| Cart-first UX | Cart abandonment rate | < 25% | Day 30 |
| Multi-merchant routing | Driver wait time per stop | < 4 min avg | Week 2 |
| Multi-merchant routing | On-time delivery rate | > 85% | Month 1 |
| Trust digitization | "Felt like my neighborhood" survey | > 80% positive | Month 1 |

---

### Risk Mitigation

| Innovation Risk | Mitigation |
|---|---|
| Cart-first UX confuses users | Show merchant name at cart review; onboarding tooltip explains model |
| Multi-stop routing increases delivery time | Cap at 2 merchant stops in v1; set honest ETA expectations in-app |
| Trust digitization doesn't translate digitally | Qualitative user testing with local merchant personas pre-launch |
| Rule-based routing suboptimal | Launch simple, measure, iterate — ML routing is v2 |

---

## Mobile App Specific Requirements

### Project-Type Overview

Hamama comprises four distinct application surfaces built on a shared backend:
1. **Customer App** — iOS + Android, primary ordering interface
2. **Merchant App** — iOS + Android, order fulfillment interface
3. **Driver App** — iOS + Android, delivery and navigation interface
4. **Admin Dashboard** — Web-based operations and management interface

All three mobile apps will be built with **Flutter** (cross-platform) to maximize code reuse, reduce development time by ~40%, and ensure consistent behavior across iOS and Android with a single codebase.

---

### Platform Requirements

| Requirement | Customer App | Merchant App | Driver App |
|---|---|---|---|
| **Framework** | Flutter | Flutter | Flutter |
| **iOS minimum** | iOS 14+ | iOS 14+ | iOS 14+ |
| **Android minimum** | Android 8.0+ | Android 8.0+ | Android 8.0+ |
| **App size target** | < 30MB | < 20MB | < 20MB |
| **Orientation** | Portrait only | Portrait only | Portrait only |
| **Tablet support** | Not required (MVP) | Optional | Not required |

---

### Device Features & Permissions

**Customer App:**
- `Location` (foreground) — GPS-based address detection; required at order placement
- `Push notifications` — Order status updates; required for core experience
- `Camera` — Not required in MVP

**Merchant App:**
- `Push notifications` — New order alerts; required (audio + vibration)
- `Camera` — Required for field agent onboarding (product photo capture)
- `Wake lock` — Screen stays on while app is open (prevents missed orders)

**Driver App:**
- `Location` (foreground + background) — Required for navigation and order tracking
- `Push notifications` — New order assignment alerts
- `Camera` — Required for delivery confirmation photo
- `Wake lock` — Prevents phone sleep during active delivery

---

### Offline Resilience

| Surface | Offline Behavior |
|---|---|
| Customer App | Graceful error message; no cart data loss on reconnect |
| Merchant App | Order queue cached locally up to 2 hours; audio alert still fires |
| Driver App | Last known route cached; location updates resume on reconnect |

---

### Push Notifications Strategy

| Notification Type | Recipient | Trigger |
|---|---|---|
| New order received | Merchant | Customer places order |
| Order accepted | Customer | Merchant accepts |
| Driver assigned | Customer | Driver accepts order |
| Driver en route | Customer | Driver departs last merchant |
| Order delivered | Customer + Merchant | Driver confirms delivery |
| Cashout received | Driver | Instant cashout processed |

All notifications must work when app is in background and terminated state (FCM + APNs).

---

### App Store Compliance

**Apple App Store:**
- Privacy nutrition label: Location (precise), Notifications
- In-app purchases: Not used (payments handled outside App Store)
- TestFlight for internal beta before public release

**Google Play Store:**
- Target API level: Android 14 (API 34)
- Background location requires explicit justification (driver app only)
- Data safety form must be completed before submission

---

### Authentication

- OTP-only via phone number — no email, no social login
- SMS gateway: local Egyptian provider preferred (TBD)
- OTP expiry: 5 minutes; max 5 attempts before 15-minute lockout (FR-01.3)
- Session: JWT tokens with 30-day refresh cycle
- Biometric login: Post-MVP

---

### Technical Architecture Considerations

- **Codebase:** Single Flutter repo with flavor configuration for 3 apps (shared components, separate routing/business logic)
- **State management:** Riverpod or BLoC (team to decide)
- **API:** REST + WebSocket for real-time order status
- **Local storage:** Hive or SQLite for offline order queue
- **Maps:** Google Maps Flutter plugin for customer pin; deep-link to Google Maps / Apple Maps for driver navigation
- **Analytics:** Firebase Analytics (free tier covers MVP scale)
- **Crash reporting:** Firebase Crashlytics from Day 1
- **CI/CD:** GitHub Actions → TestFlight + Play Store internal track
- **Minimum team:** 2 Flutter developers + 1 backend developer + 1 QA

---

## Project Scoping & Phased Development

### MVP Strategy & Philosophy

**MVP Approach:** Experience MVP — deliver a complete, polished end-to-end experience for all three user types (customer, merchant, driver) from Day 1. No shortcuts on core experience; shortcuts on non-critical features only.

**Rationale:** Hamama's value proposition depends on all three sides of the marketplace functioning simultaneously. A partial MVP cannot validate the core hypothesis: that a unified multi-merchant neighborhood cart with real drivers is viable in Egypt.

**Resource Requirements:**
- 2 Flutter developers (full-time)
- 1 backend developer (full-time)
- 1 QA engineer (full-time)
- 1 field operations manager
- 2–3 field agents for merchant onboarding
- Estimated timeline: **6–8 weeks** to production-ready MVP

---

### MVP Feature Set (Phase 1)

**Core User Journeys Supported:** Dina (customer) · Uncle Hassan (merchant) · Mohamed (driver) · Sara (operations)

**Customer App — Must-Have:**
- OTP phone login
- Product-first browsing with GPS-based merchant auto-selection
- Multi-merchant unified cart (up to 3 merchant stops per order)
- Cash on delivery + Vodafone Cash + InstaPay
- Order status updates: preparing → picked up → delivered
- GPS pin auto-detect with manual adjustment
- Emoji-based post-delivery rating
- Basic referral system
- First-order delight: digital coupon + personalized message

**Merchant App — Must-Have:**
- OTP login
- New Orders / Ready Orders two-button interface
- Audio alert + vibration for incoming orders
- Offline order queue (up to 2 hours without connectivity)
- Default available inventory; one-tap hide for out-of-stock
- Field agent onboarding flow (photo capture + menu setup)

**Driver App — Must-Have:**
- OTP login + identity verification
- Order accept/reject
- Multi-stop route display (rule-based, up to 3 stops)
- Per-merchant pickup confirmation
- Delivery confirmation with photo
- Instant cashout to Vodafone Cash
- Earnings summary screen

**Admin Dashboard (Web) — Must-Have:**
- Merchant onboarding approval workflow
- Real-time order monitoring
- Driver management and manual payout override
- Basic operations reporting

---

### Explicitly Out of MVP

| Feature | Reason Deferred | Target Phase |
|---|---|---|
| Real-time GPS map for customer | Status updates sufficient | Phase 2 |
| Scheduled/recurring orders | Retention feature, not acquisition | Phase 2 |
| Group orders | Not a launch blocker | Phase 2 |
| International card payments | Workaround exists via InstaPay transfer | Phase 2 |
| Hamama Plus subscription | Post-revenue validation | Phase 2 |
| Merchant analytics dashboard | Needs volume to be meaningful | Phase 2 |
| AI smart recommendations | Requires order history data first | Phase 3 |
| Voice ordering | Arabic NLP complexity | Phase 3 |
| Dark stores / micro-fulfillment | Requires significant capital | Phase 3 |

---

### Post-MVP Features

**Phase 2 — Growth (Q2–Q3 2026):**
Real-time GPS map · Scheduled and recurring orders · International card payments · Group orders · Merchant analytics · Driver gamification · Hamama Plus subscription · Neighborhood expansion to 2nd and 3rd zones

**Phase 3 — Expansion (Q4 2026–2027):**
AI recommendations · Voice ordering in Arabic · Recipe-to-cart · B2B corporate catering · Hamama Pay · Dark store pilots · Multi-city expansion

---

### Go-to-Market Prerequisites

Launch must not proceed without all of the following:

| Prerequisite | Owner |
|---|---|
| Select first launch street (8+ merchants, 500+ residents within 1km) | Youssef + Sara |
| Sign 8–10 merchant exclusivity agreements | Field agents |
| Build waitlist: 500 signups from launch zone | Marketing |
| Hire and train field agent team (minimum 3 agents) | Sara |
| Complete CBE-compliant payment gateway integration | Dev team |
| Legal entity registered + Arabic privacy policy published | Legal |
| Define and publish failed delivery policy | Product |
| 10 verified drivers with tested instant cashout | Operations |
| Performance tested on throttled 3G — core screens < 3 seconds | QA |

---

### Risk Mitigation Strategy

**Technical:** Multi-stop routing capped at 3 stops in v1 (rule-based only). Payment integration tested 2 weeks in sandbox. Offline edge cases tested with simulated 3G drops.

**Market:** Invited-only waitlist launch on single street solves cold start. Merchant exclusivity + free 3-month trial removes onboarding barrier. Deep local relationships create switching cost before competitors respond.

**Resource:** If timeline threatened, cut: real-time GPS map + referral system + first-order delight. Core = cart + payment + delivery confirmation.

---

## Functional Requirements

> **Scope Note:** This section defines the complete capability contract for Hamama MVP (Option A — all 3 apps). UX designers will ONLY design what is listed here. Architects will ONLY support what is listed here. Epic breakdown will ONLY implement what is listed here. Anything not listed is explicitly Post-MVP.

---

### FR-01 — Authentication & Identity Management

| ID | Requirement | Priority | App |
|---|---|---|---|
| FR-01.1 | The system shall allow new users to register using a mobile phone number with OTP verification (Vodafone / Etisalat / Orange / WE) | Must-Have | Customer, Merchant, Driver |
| FR-01.2 | The system shall allow returning users to log in via OTP (no password required) | Must-Have | Customer, Merchant, Driver |
| FR-01.3 | The system shall lock accounts after 5 consecutive failed OTP attempts for 15 minutes | Must-Have | All |
| FR-01.4 | The system shall require drivers to upload a National ID photo and selfie for identity verification before activation | Must-Have | Driver |
| FR-01.5 | The system shall require admin approval before a merchant account becomes active | Must-Have | Merchant |
| FR-01.6 | The system shall support session persistence — users remain logged in across app restarts unless they explicitly log out | Must-Have | All |

---

### FR-02 — Location & Address Management

| ID | Requirement | Priority | App |
|---|---|---|---|
| FR-02.1 | The system shall auto-detect customer location using device GPS on first launch and request permission explicitly | Must-Have | Customer |
| FR-02.2 | The system shall allow customers to manually adjust their delivery pin on a map if GPS is inaccurate | Must-Have | Customer |
| FR-02.3 | The system shall allow customers to save and name multiple addresses (Home, Work, Other) | Must-Have | Customer |
| FR-02.4 | The system shall automatically select the nearest eligible merchant(s) based on the customer's saved/active delivery address | Must-Have | Customer |
| FR-02.5 | The system shall provide a deep link to Google Maps / Apple Maps for driver navigation to pickup and dropoff points | Must-Have | Driver |
| FR-02.6 | The system shall allow field agents to set the GPS coordinates for merchant storefronts during onboarding | Must-Have | Admin / Field Agent |

---

### FR-03 — Product Discovery & Cart-First UX

| ID | Requirement | Priority | App |
|---|---|---|---|
| FR-03.1 | The system shall allow customers to search for products by name across all active merchants within their delivery zone | Must-Have | Customer |
| FR-03.2 | The system shall display category-based browsing (Grocery, Pharmacy, Produce, Dairy, Meals) as the primary discovery interface | Must-Have | Customer |
| FR-03.3 | The system shall support multi-merchant carts — a single cart may contain items from up to 3 different merchants | Must-Have | Customer |
| FR-03.4 | The system shall automatically assign a product to the nearest available merchant carrying that product — the customer does not manually choose the merchant | Must-Have | Customer |
| FR-03.5 | The system shall display the source merchant name next to each item in the cart for transparency | Must-Have | Customer |
| FR-03.6 | The system shall allow customers to adjust item quantity (+/-) or remove items from the cart before checkout | Must-Have | Customer |
| FR-03.7 | The system shall display a running total (items + delivery fee) at all times in the cart view | Must-Have | Customer |
| FR-03.8 | The system shall hide products that a merchant has marked as out-of-stock from customer search results | Must-Have | Customer |
| FR-03.9 | The system shall display a "Reorder" shortcut on the customer home screen for their most recent order — tapping it pre-populates the cart with all previous items in one action | Must-Have | Customer |

---

### FR-04 — Order Placement & Payment

| ID | Requirement | Priority | App |
|---|---|---|---|
| FR-04.1 | The system shall support Cash on Delivery as a payment method | Must-Have | Customer |
| FR-04.2 | The system shall support Vodafone Cash as a digital payment method | Must-Have | Customer |
| FR-04.3 | The system shall support InstaPay as a digital payment method | Must-Have | Customer |
| FR-04.4 | The system shall charge a single unified delivery fee per order regardless of the number of merchants in the cart | Must-Have | Customer |
| FR-04.5 | The system shall send an order confirmation notification with estimated delivery time (ETA) immediately after order placement | Must-Have | Customer |
| FR-04.6 | The system shall automatically apply a first-order coupon (free delivery or discount) for customers placing their first order | Must-Have | Customer |
| FR-04.7 | The system shall allow customers to cancel an order before any merchant has accepted it, with no charge | Must-Have | Customer |
| FR-04.8 | The system shall display a clear failed delivery policy at checkout and in order confirmation (who is responsible if delivery fails) | Must-Have | Customer |

---

### FR-05 — Order Fulfillment (Merchant Side)

| ID | Requirement | Priority | App |
|---|---|---|---|
| FR-05.1 | The system shall deliver an audio alert + vibration for all new incoming orders — even when the merchant app is in the background | Must-Have | Merchant |
| FR-05.2 | The system shall allow merchants to accept or reject an incoming order within a defined timeout window (default: 3 minutes) | Must-Have | Merchant |
| FR-05.3 | The system shall allow merchants to mark an order as "Ready for Pickup" once items are prepared | Must-Have | Merchant |
| FR-05.4 | The system shall display a list of all active orders with their current status on the merchant home screen | Must-Have | Merchant |
| FR-05.5 | The system shall queue incoming orders locally on the device if internet connectivity is lost, and sync automatically when connectivity is restored | Must-Have | Merchant |
| FR-05.6 | The system shall allow merchants to hide individual products (mark as out-of-stock) with a single tap | Must-Have | Merchant |
| FR-05.7 | The system shall support a simplified field-agent-assisted onboarding flow: field agent logs in as agent, registers merchant phone, sets GPS, adds initial product catalog | Must-Have | Merchant / Admin |

---

### FR-06 — Delivery & Driver Operations

| ID | Requirement | Priority | App |
|---|---|---|---|
| FR-06.1 | The system shall assign a driver a multi-stop route (up to 3 merchant pickups per trip) based on proximity and order readiness | Must-Have | Driver |
| FR-06.2 | The system shall display an optimized pickup and dropoff sequence to the driver | Must-Have | Driver |
| FR-06.3 | The system shall require the driver to confirm pickup at each merchant stop (tap "Picked Up") before proceeding | Must-Have | Driver |
| FR-06.4 | The system shall require the driver to take a photo confirmation at delivery dropoff | Must-Have | Driver |
| FR-06.5 | The system shall allow drivers to request an instant cashout of their earned balance at any time | Must-Have | Driver |
| FR-06.6 | The system shall transfer driver earnings via Vodafone Cash within 5 minutes of a cashout request | Must-Have | Driver |
| FR-06.7 | The system shall display the driver's daily and weekly earnings summary, broken down by order | Must-Have | Driver |
| FR-06.8 | The system shall assign a "Star Driver" badge to drivers who maintain a rating of 4.8 or above across a minimum of 50 completed deliveries, and surface them first in order assignment priority | Should-Have | Driver |
| FR-06.9 | The system shall display a driver's tier progression (Driver → Star Driver → VIP Driver) on their profile screen, including the criteria needed to advance to the next tier | Should-Have | Driver |

---

### FR-07 — Order Tracking & Communication

| ID | Requirement | Priority | App |
|---|---|---|---|
| FR-07.1 | The system shall send push notifications to the customer at every order status change: Confirmed → Merchant Accepted → Ready → Picked Up → Delivered | Must-Have | Customer |
| FR-07.2 | The system shall display an active order status screen (text-based, no map) showing current step and ETA range (e.g., "15–25 min") — not a precise single minute to avoid trust-breaking inaccuracies | Must-Have | Customer |
| FR-07.3 | The system shall display the assigned driver's name and photo to the customer after pickup | Must-Have | Customer |
| FR-07.4 | The system shall prompt the customer to rate the delivery experience using an emoji reaction scale (😍 Excellent / 😊 Good / 😐 OK / 😤 Not Good) after order completion — no numeric stars | Must-Have | Customer |
| FR-07.5 | The system shall allow customers to optionally submit a text review in addition to the emoji rating | Should-Have | Customer |
| FR-07.6 | The system shall support sending a delivery notification to a third-party phone number (for remote orders — e.g., customer abroad sending to family) | Must-Have | Customer |

---

### FR-08 — Trust, Safety & Referrals

| ID | Requirement | Priority | App |
|---|---|---|---|
| FR-08.1 | The system shall display the merchant's cumulative rating to customers on all product and merchant listing pages | Must-Have | Customer |
| FR-08.2 | The system shall display the driver's name, photo, and rating to the customer before the driver arrives for delivery | Must-Have | Customer |
| FR-08.3 | The system shall allow customers to generate and share a personalized referral link | Must-Have | Customer |
| FR-08.4 | The system shall automatically apply a referral discount to the new customer's first order when they sign up via a referral link | Must-Have | Customer |
| FR-08.5 | The system shall display a personalized first-order delight message and attach a second-order coupon upon successful first delivery | Must-Have | Customer |
| FR-08.6 | The system shall allow customers to mark their profile as "Senior" — orders from senior-flagged accounts shall be assigned only to drivers with a rating of 4.9 or above and completed identity verification | Must-Have | Customer / Admin |

---

### FR-09 — Merchant Subscription & Revenue Tracking

| ID | Requirement | Priority | App |
|---|---|---|---|
| FR-09.1 | The system shall display each merchant's total order count and total earnings (per day / per week / per month) on the merchant dashboard | Must-Have | Merchant |
| FR-09.2 | The system shall display the merchant's current subscription tier (Free Trial / Starter / Growth / Premium) and renewal date | Must-Have | Merchant |
| FR-09.3 | The system shall allow admins to manually upgrade or downgrade merchant subscription tiers | Must-Have | Admin |
| FR-09.4 | The system shall notify merchants 7 days before their free trial expires with upgrade options | Must-Have | Merchant |

---

### FR-10 — Platform Administration

| ID | Requirement | Priority | App |
|---|---|---|---|
| FR-10.1 | The system shall provide admins with a real-time order monitoring dashboard showing all active orders, their status, and assigned drivers | Must-Have | Admin |
| FR-10.2 | The system shall support admin approval/rejection of new merchant onboarding applications with a reason field | Must-Have | Admin |
| FR-10.3 | The system shall allow admins to activate or deactivate any customer, merchant, or driver account instantly | Must-Have | Admin |
| FR-10.4 | The system shall provide CSV export of orders, merchant earnings, and driver payouts for any selected date range | Must-Have | Admin |
| FR-10.5 | The system shall allow admins to manually override driver payout amounts (e.g., for dispute resolution) with an audit log entry | Must-Have | Admin |
| FR-10.6 | The system shall allow admins to assign field agents to specific geographic zones | Must-Have | Admin |

---

### Functional Requirements Summary

| Area | # of FRs | Key Principle |
|---|---|---|
| Authentication & Identity | 6 | OTP-only, admin-gated merchant approval |
| Location & Address | 6 | GPS auto-detect, manual pin correction |
| Product Discovery & Cart | 9 | Cart-first UX — product search, not shop search; one-tap reorder |
| Order Placement & Payment | 8 | Cash + Vodafone Cash + InstaPay, unified fee |
| Order Fulfillment (Merchant) | 7 | Audio alert, offline queue, field agent onboarding |
| Delivery & Driver Ops | 9 | Multi-stop routing, photo confirmation, instant cashout; Star Driver tier |
| Order Tracking | 6 | Push notifications, ETA range, emoji rating |
| Trust, Safety & Referrals | 6 | Ratings visible before interaction; Trusted Driver for seniors |
| Merchant Subscription | 4 | Subscription tracking, trial expiry notification |
| Platform Administration | 6 | Real-time monitoring, audit logs, zone assignment |
| **Total** | **67** | |

---

## Non-Functional Requirements

> **Scope Note:** These requirements specify HOW WELL the system must perform. Only categories directly applicable to Hamama are documented. Each requirement is specific and measurable. All items below apply to the MVP unless explicitly noted as Phase 2.

---

### NFR-01 — Performance

| ID | Requirement | Metric |
|---|---|---|
| NFR-01.1 | Core customer screens (home, cart, order confirmation) must load within **3 seconds** on a throttled 3G connection (1 Mbps) | Pre-launch performance testing |
| NFR-01.2 | Push notifications for order status changes must be delivered within **10 seconds** of the triggering event | End-to-end staging test |
| NFR-01.3 | Merchant incoming order audio alert must trigger within **5 seconds** of order placement | Acceptance testing |
| NFR-01.4 | Product search results must return within **2 seconds** for a catalog of up to 500 products per zone | Load tested at 500 SKUs |
| NFR-01.5 | Driver assignment must complete within **30 seconds** of all merchant acceptances | Algorithmic SLA |

---

### NFR-02 — Security

| ID | Requirement | Enforcement Method |
|---|---|---|
| NFR-02.1 | All data in transit must be encrypted using **TLS 1.2 or higher** | Enforced at API gateway |
| NFR-02.2 | All PII (name, phone, address, National ID scans) must be encrypted at rest using **AES-256** | Database-level encryption |
| NFR-02.3 | National ID images and driver selfies must be stored in a **private, access-controlled bucket** — no publicly accessible URLs | Cloud storage: private bucket + signed URLs |
| NFR-02.4 | Payment transactions must be processed exclusively through a **CBE-licensed gateway** — no card data stored on Hamama servers (PCI-DSS scope minimization) | Architecture requirement |
| NFR-02.5 | OTP codes must expire within **5 minutes** and be single-use | Auth service rule |
| NFR-02.6 | All admin actions (account activation, manual payouts, tier changes) must generate an **immutable audit log entry** | Always-on server-side logging |
| NFR-02.7 | The system must comply with **Egypt's Data Protection Law 151/2020**: user data deletion on request within 72 hours; explicit informed consent captured at registration | Legal compliance requirement |

---

### NFR-03 — Reliability & Availability

| ID | Requirement | Target |
|---|---|---|
| NFR-03.1 | The customer-facing ordering system must maintain **99.5% uptime** during peak hours (6 AM–11 PM EET) | Monthly SLA |
| NFR-03.2 | The merchant app must function offline for order queuing — minimum **2 hours** of offline operation with automatic sync on reconnect | Tested with simulated network drops |
| NFR-03.3 | The driver app must retain last-assigned route and order details in local storage if connectivity drops mid-delivery | Airplane-mode simulation test |
| NFR-03.4 | The system must implement automatic retry for failed payment transactions — maximum **3 retries within 60 seconds** before failing the order | Payment service rule |
| NFR-03.5 | Planned maintenance windows must **not occur between 6 AM–11 PM EET**; maintenance communicated at least 24 hours in advance | Operations policy |

---

### NFR-04 — Scalability

| ID | Requirement | Target |
|---|---|---|
| NFR-04.1 | The backend must support **1,000 concurrent active orders** without performance degradation — MVP launch benchmark | Load test before launch |
| NFR-04.2 | The system architecture must support horizontal scaling to **10,000 concurrent orders** without architectural redesign — Phase 2 readiness | Architecture decision |
| NFR-04.3 | The product catalog must support up to **10,000 unique SKUs per zone** without search degradation | Database indexing requirement |
| NFR-04.4 | The system must support **50 simultaneous active driver sessions** per zone at MVP, with a clear path to 500 per zone | MVP load test |

---

### NFR-05 — Usability & Localization

| ID | Requirement | Enforcement |
|---|---|---|
| NFR-05.1 | The primary language of all three apps must be **Arabic (Egyptian dialect)** — all UI strings, notifications, and error messages default to ar-EG | Default locale: ar-EG |
| NFR-05.2 | The merchant app must be completable by a **digital-literacy-limited user** (age 40+, basic smartphone) — zero free-text entry required in any core flow | UX acceptance criterion |
| NFR-05.3 | Minimum interactive tap target size: **48×48dp** (Android) / **44×44pt** (iOS) | UI engineering standard |
| NFR-05.4 | All three apps must implement **RTL (right-to-left) layout** throughout | Flutter `Directionality` widget enforced globally |
| NFR-05.5 | Apps must respect **device-level accessibility text size settings** — no fixed font sizes that override system preferences | Accessibility requirement |
| NFR-05.6 | All interactive icons in the merchant app must be paired with **Arabic text labels** — no icon-only navigation | UX rule |
| NFR-05.7 | The system shall send merchants an automated weekly push notification summarizing their order count and earnings for the past 7 days in a celebratory tone (e.g., "مبروك! بعت 47 أوردر الأسبوع ده") — this is a behavioral requirement, not optional analytics | Must-Have |

---

### NFR-06 — Integration & Compatibility

| ID | Requirement | Target |
|---|---|---|
| NFR-06.1 | Customer and merchant apps must support **Android 8.0 (API 26)** and above | Minimum Android SDK |
| NFR-06.2 | Customer and merchant apps must support **iOS 14** and above | Minimum iOS deployment target |
| NFR-06.3 | Vodafone Cash API integration must handle timeout gracefully — display user-friendly error + retry option within **3 seconds** | Integration contract |
| NFR-06.4 | InstaPay integration must validate transaction reference **before** confirming payment — no order confirmation on unverified transactions | Payment integrity rule |
| NFR-06.5 | SMS OTP must **automatically failover** to a secondary SMS provider if the primary provider fails within 10 seconds | Failover architecture |
| NFR-06.6 | Driver navigation deep-links must work on both Android and iOS, with a **graceful fallback** if no maps app is installed | Cross-platform rule |

---

### Non-Functional Requirements Summary

| Category | # of NFRs | Primary Concern |
|---|---|---|
| Performance | 5 | 3G load times, notification latency |
| Security | 7 | PII encryption, CBE compliance, Data Law 151/2020 |
| Reliability & Availability | 5 | 99.5% uptime, offline resilience |
| Scalability | 4 | 1K → 10K order path without redesign |
| Usability & Localization | 7 | Arabic-first, RTL, low-literacy merchant UX; weekly merchant celebration |
| Integration & Compatibility | 6 | Android 8+, iOS 14+, payment failovers |
| **Total** | **34** | |
