# Story 15-5: Performance Load Testing — NFR-01 Benchmark Validation

Status: ready-for-dev

## Story

As a platform operator preparing for production launch,
I want automated performance load tests that validate the system meets all NFR-01 benchmarks before and after each release,
So that performance regressions are caught in CI before they reach customers.

## Acceptance Criteria

1. **[Home screen load time ≤ 3s on 3G]** Given a simulated 1 Mbps / 3G connection, when 100 concurrent virtual users each call the customer home screen API (`GET /api/v1/neighborhoods/:id/products`), then 95% of responses complete within 3 seconds (p95 ≤ 3000ms).

2. **[Product search ≤ 2s]** Given 100 concurrent virtual users each call `GET /api/v1/products/search?q=...` against a catalog of 500 products per zone, then p95 response time ≤ 2000ms.

3. **[Push notification delivery ≤ 10s]** Given an order status change triggers a push notification, when 50 concurrent orders are updated simultaneously, then all push notification payloads are enqueued for delivery within 10 seconds (measured at the FCM enqueue call, not device receipt).

4. **[Driver assignment ≤ 30s]** Given all merchants in an order have accepted, when the driver assignment algorithm runs, then assignment completes within 30 seconds for 50 concurrent new driver assignments.

5. **[Merchant order alert ≤ 5s]** Given a new order is placed, when the merchant app is connected via Socket.IO, then the `order:new` Socket.IO event is received by the merchant client within 5 seconds of order creation (measured from DB insert to Socket.IO emit).

6. **[Throughput: 1,000 concurrent active orders]** Given 1,000 active orders in various statuses across all zones (NFR-04.1), when the load test runs the full order lifecycle (create → accept → ready → assign driver → deliver), then the backend sustains 1,000 concurrent orders without error rate exceeding 0.1%.

7. **[CI gate]** Given a PR is opened against the main branch, when the load test suite runs in CI, then the build fails if any NFR-01 or NFR-04.1 threshold is breached; the CI output shows a summary table of actual vs target values for each benchmark.

8. **[Performance report artifact]** Given the load test completes in CI or locally, then a `performance-report.html` artifact is generated showing: response time percentiles (p50, p75, p95, p99), throughput (req/s), error rate, and a pass/fail badge per benchmark.

## Tasks / Subtasks

- [ ] Task 1 — k6 test suite setup
  - [ ] Create `scripts/load-tests/` directory
  - [ ] Install k6 documentation in `scripts/load-tests/README.md` (no npm install — k6 is a standalone binary)
  - [ ] Create `scripts/load-tests/config.js` — shared thresholds matching NFR-01 targets:
    ```javascript
    export const THRESHOLDS = {
      home_screen:   { p95: 3000 },
      product_search: { p95: 2000 },
      order_create:  { p95: 5000 },
      driver_assign: { p95: 30000 },
    }
    ```

- [ ] Task 2 — k6 scenario: Home screen (NFR-01.1)
  - [ ] `scripts/load-tests/scenarios/home-screen.js`
  - [ ] 100 VUs, 2-minute duration, ramp-up 30s
  - [ ] GET `/api/v1/neighborhoods/{neighborhoodId}/products` with auth token
  - [ ] Threshold: `http_req_duration{scenario:home_screen}: p(95)<3000`
  - [ ] Add network throttling via `limitRate` option to simulate 1 Mbps

- [ ] Task 3 — k6 scenario: Product search (NFR-01.4)
  - [ ] `scripts/load-tests/scenarios/product-search.js`
  - [ ] 100 VUs, 2 minutes
  - [ ] GET `/api/v1/products/search?q=بطاطس&neighborhoodId={id}`
  - [ ] Seed data requirement: zone must have 500 products — add seeding note in README

- [ ] Task 4 — k6 scenario: Order lifecycle throughput (NFR-04.1)
  - [ ] `scripts/load-tests/scenarios/order-lifecycle.js`
  - [ ] 200 VUs ramping to simulate 1,000 concurrent orders
  - [ ] Lifecycle: authenticate customer → add to cart → checkout → poll order status
  - [ ] Uses k6 `scenarios` with `constant-arrival-rate` executor
  - [ ] Threshold: error rate < 0.1%; http_req_duration p95 < 5000ms for create-order

- [ ] Task 5 — k6 scenario: Driver assignment latency (NFR-01.5)
  - [ ] `scripts/load-tests/scenarios/driver-assignment.js`
  - [ ] Script that places orders and times the interval from merchant-accepted to driver-assigned status
  - [ ] Uses k6 `check` to assert transition happens within 30s
  - [ ] Requires seeded active driver pool in test environment

- [ ] Task 6 — Push notification timing (NFR-01.2)
  - [ ] Create `scripts/load-tests/scenarios/push-notification-timing.js`
  - [ ] Calls `PATCH /api/v1/merchant/orders/:id/accept` for 50 orders simultaneously
  - [ ] Measures time from request to Socket.IO event receipt using k6 WebSocket client
  - [ ] Threshold: p95 of Socket.IO delivery < 10,000ms

- [ ] Task 7 — Test data seeder
  - [ ] Create `scripts/load-tests/seed-load-test-data.ts` — inserts: 1 neighborhood, 10 merchants, 500 products, 50 customers, 20 drivers (all pre-verified), 10 field agents
  - [ ] Generates and exports auth tokens for each persona into `scripts/load-tests/test-tokens.json` (gitignored)
  - [ ] Add npm script `"load-test:seed"` in `backend/api/package.json`

- [ ] Task 8 — CI integration (GitHub Actions)
  - [ ] Add `.github/workflows/performance.yml`
  - [ ] Triggers on: `workflow_dispatch` (manual) and `schedule: '0 3 * * 1'` (weekly Monday 3am)
  - [ ] Steps: start test DB + backend via `docker-compose`, seed test data, run k6 scenarios, upload `performance-report.html` as artifact, fail job if any threshold breached
  - [ ] Use `grafana/k6-action@v0.3.0` GitHub Action
  - [ ] Do NOT run on every PR (too slow for daily development) — use weekly schedule + manual trigger

- [ ] Task 9 — Performance report generation
  - [ ] Add k6 `handleSummary` to each scenario to emit JSON summary
  - [ ] Create `scripts/load-tests/generate-report.js` — reads all JSON summaries, generates `performance-report.html` with pass/fail per NFR benchmark using a simple HTML template

- [ ] Task 10 — Local run docs
  - [ ] Add `scripts/load-tests/README.md`: how to install k6, how to seed, how to run each scenario, how to interpret results

## Dev Notes

### Architecture Guardrails
- **k6 not Jest**: Use k6 for load testing — it's purpose-built, handles virtual users natively, and integrates with GitHub Actions. Do NOT attempt to run load tests via Jest or Supertest.
- **Isolated test environment**: Load tests MUST run against a dedicated test DB/environment — never against production. The CI workflow starts its own Docker stack.
- **Network throttle**: k6's `limitRate` option simulates bandwidth but not latency. For true 3G simulation (200ms RTT), add `sleep(0.2)` between requests or use a traffic shaper in Docker. For MVP, latency simulation is optional — focus on server-side p95.
- **500 products per zone**: NFR-01.4 specifies this exact scale. The seeder must insert exactly 500 products in the test zone to make the benchmark meaningful.
- **1,000 concurrent orders** (NFR-04.1): Run this scenario against a box with ≥ 2 vCPUs to avoid CI runner becoming the bottleneck. Use a `t3.medium` runner or equivalent.
- **Driver assignment benchmark**: The 30s target (NFR-01.5) includes BullMQ job processing + DB queries. Ensure Redis and Postgres containers are on the same Docker network for minimal overhead in CI.

### NFR Reference
- NFR-01.1: Core screens ≤ 3s on 1 Mbps 3G
- NFR-01.2: Push notifications ≤ 10s
- NFR-01.3: Merchant audio alert ≤ 5s
- NFR-01.4: Product search ≤ 2s for 500 products
- NFR-01.5: Driver assignment ≤ 30s
- NFR-04.1: 1,000 concurrent active orders without degradation

### Existing Codebase Context
- CI workflows: `.github/workflows/` (Story 1-4)
- Docker deploy: `deploy/docker-compose.yml` (Story 1-4)
- Seed scripts: `scripts/` (Story 1-2)
- BullMQ / driver assignment: `backend/api/src/modules/` (Stories 6-1, 6-4)

## Dev Agent Record

### Agent Model Used
_to be filled_

### Debug Log References
_to be filled_
