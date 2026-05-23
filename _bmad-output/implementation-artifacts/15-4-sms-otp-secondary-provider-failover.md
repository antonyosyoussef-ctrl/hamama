# Story 15-4: SMS OTP Secondary Provider Failover

Status: ready-for-dev

## Story

As a customer or driver or merchant,
I want my OTP SMS to be delivered reliably even when the primary SMS provider is down or slow,
So that I can always log in or register without being blocked by a single provider outage — complying with NFR-06.5.

## Acceptance Criteria

1. **[Primary provider attempt]** Given a user requests an OTP, when the primary SMS provider (Firebase Phone Auth / primary gateway) is called, then the system waits up to 10 seconds for a successful dispatch acknowledgement.

2. **[Automatic failover to secondary]** Given the primary provider does not respond or returns an error within 10 seconds, then the system automatically falls over to the secondary SMS provider (e.g., Twilio or Infobip) and sends the OTP via the secondary; the user receives the OTP without any extra action required; the failover is transparent.

3. **[OTP validity preserved on failover]** Given the system fails over to the secondary provider, then the same OTP code and expiry window (5 minutes, single-use — NFR-02.5) generated before the failover attempt is used — no new code is generated; the user can enter either code if both SMSes are eventually delivered.

4. **[Alert on failover]** Given the secondary provider is used for any OTP delivery, then a Sentry alert is fired with `level: 'warning'` and `{ userId, provider: 'secondary', reason }` — enabling ops monitoring of primary provider health.

5. **[Both providers fail]** Given both primary and secondary providers fail to deliver within their respective timeouts, then the user sees: "تعذّر إرسال رمز التحقق — يرجى المحاولة بعد قليل" and the system records the failure in Sentry with `level: 'error'`.

6. **[Rate limiting preserved]** Given the same phone number requests OTP, then the existing rate limit (max 5 attempts in 15 minutes — NFR-02.5 lockout) applies across both providers combined — a failover does not reset or bypass the rate limit counter.

7. **[Admin visibility]** Given the admin BI dashboard (Story 13-5), then an "OTP Delivery Stats" widget shows: OTPs sent via primary vs secondary per day, failure rate, and average delivery time.

## Tasks / Subtasks

- [ ] Task 1 — SmsService abstraction
  - [ ] Create `backend/api/src/common/services/sms.service.ts` with interface `SmsProvider`:
    ```typescript
    interface SmsProvider {
      send(phone: string, message: string): Promise<{ messageId: string }>
    }
    ```
  - [ ] Implement `FirebaseSmsProvider` — uses `firebase-admin` `auth().generateSignInWithEmailLink` pattern or direct SMS via Firebase Extensions; OR wraps the existing OTP trigger logic
  - [ ] Implement `TwilioSmsProvider` — uses `twilio` npm package; reads `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` from env
  - [ ] Add env vars `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` to `.env.example` and `deploy/docker-compose.yml`

- [ ] Task 2 — FailoverSmsService
  - [ ] Create `backend/api/src/common/services/failover-sms.service.ts`
  - [ ] Constructor injects `primaryProvider: SmsProvider` and `secondaryProvider: SmsProvider`
  - [ ] `sendWithFailover(phone, message)`:
    1. Attempt primary with `Promise.race([primary.send(...), timeout(10000)])`
    2. On timeout or error: log warning, attempt secondary with 10s timeout
    3. On secondary failure: throw `SmsDeliveryFailedError`
  - [ ] Fire Sentry warning on failover, Sentry error on total failure
  - [ ] Register `FailoverSmsService` as global provider; inject into `AuthModule`

- [ ] Task 3 — OTP rate limiting cross-provider
  - [ ] Ensure the existing OTP rate limit counter (Redis key `otp:attempts:{phone}`) is checked BEFORE calling `FailoverSmsService.sendWithFailover` — never after
  - [ ] The rate limit counter increments once per OTP request regardless of provider used
  - [ ] Verify existing Story 2-1/2-2 rate limit logic uses Redis (not in-memory) — if in-memory, migrate to Redis now

- [ ] Task 4 — OTP delivery stats for admin BI
  - [ ] Add `OtpDeliveryLog` Prisma model: `{ id, phone (hashed), provider ('primary'|'secondary'|'failed'), deliveredAt, durationMs, createdAt }`
  - [ ] Run `pnpm prisma migrate dev --name add-otp-delivery-log`
  - [ ] `FailoverSmsService` writes a log record after each attempt
  - [ ] Add widget to Admin BI page (`apps/admin/app/bi/page.tsx`): "إحصائيات OTP" tab — daily primary/secondary/failed counts + avg duration (query from `OtpDeliveryLog`)

- [ ] Task 5 — Tests
  - [ ] `failover-sms.service.spec.ts`:
    - Primary succeeds → secondary never called
    - Primary times out (mock `Promise.race`) → secondary called → success
    - Primary times out → secondary also fails → `SmsDeliveryFailedError` thrown
    - Sentry warning fired on failover; Sentry error fired on total failure
  - [ ] `twilio-sms-provider.spec.ts` — mock Twilio client; `send` calls `messages.create` with correct from/to/body
  - [ ] Rate limit test: ensure counter increments once even when failover occurs

## Dev Notes

### Architecture Guardrails
- **Firebase Phone Auth limitation**: Firebase Phone Auth handles OTP end-to-end (generate + send via Firebase's SMS gateway). If you're using Firebase Phone Auth, you cannot inject a secondary provider into Firebase's flow. In this case, architect as follows:
  - Keep Firebase Phone Auth as the primary OTP mechanism (client-initiated)
  - Add a **NestJS-managed OTP fallback**: if the client doesn't receive the Firebase SMS within 10s (client-side timeout), the app calls `POST /api/v1/auth/otp/fallback` → NestJS generates a 6-digit OTP, stores in Redis with 5-min TTL, and sends via Twilio
  - The fallback endpoint checks the Redis rate limit before proceeding
  - This is a pragmatic approach that doesn't require replacing Firebase Auth
- **Twilio vs Infobip**: For Egypt market, Infobip has strong Egyptian carrier coverage. Twilio works but may have occasional routing delays on Vodafone Egypt. Either is acceptable — use `SECONDARY_SMS_PROVIDER=twilio|infobip` env var to switch.
- **OTP message format**: Arabic SMS — `رمز التحقق من حمامة: {code}. صالح لمدة 5 دقائق.` (under 160 chars for single SMS billing).
- **Phone normalisation**: Always normalise `+20` prefix before rate-limit lookup and SMS delivery. `01XXXXXXXXX` → `+201XXXXXXXXX`.

### NFR Reference
- NFR-06.5: "SMS OTP must automatically failover to a secondary SMS provider if the primary fails within 10 seconds."
- NFR-02.5: "OTP codes must expire within 5 minutes and be single-use."

### Existing Codebase Context
- Auth module: `backend/api/src/modules/auth/` (Stories 2-1, 2-2)
- Redis: already used for Socket.IO + BullMQ + wallet concurrency
- Sentry: `backend/api/src/common/` (Story 1-5)
- Admin BI: `apps/admin/app/bi/page.tsx` + `backend/api/src/modules/admin-bi/` (Story 13-5)

## Dev Agent Record

### Agent Model Used
_to be filled_

### Debug Log References
_to be filled_
