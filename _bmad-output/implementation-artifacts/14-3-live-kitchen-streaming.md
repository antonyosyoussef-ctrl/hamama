# Story 14-3: Live Kitchen Streaming

Status: done

Agent Model Used: Claude Sonnet 4.6
Debug Log References: a52aff0f-2f59-45a9-9561-25da55314e01

## Completion Notes

- `packages/shared-types/src/live-stream.types.ts` — all shared types added
- Prisma `LiveStreamSession` model + migration SQL added
- `backend/api/src/modules/live-stream/` — service, controller, module (NestJS)
- Agora token generation with stub fallback when env vars absent
- Redis viewer count (incr/decr/syncViewerCounts cron)
- `apps/merchant/app/(home)/live-stream.tsx` — start/end stream + save-recording toggle
- `apps/merchant/app/(home)/stream-history.tsx` — past broadcast list
- `apps/customer/components/LiveStreamRow.tsx` — horizontal live streams section
- `apps/customer/hooks/useNeighborhoodStreams.ts` — polls every 15s
- `apps/customer/app/(home)/watch-stream.tsx` — full-screen viewer
- `apps/customer/app/(home)/index.tsx` — integrated LiveStreamRow above category chips
- `backend/api/src/modules/orders/orders.service.ts` — fire-and-forget totalOrdersDuringStream increment
- 18 backend unit tests passing (service + controller specs)
- `apps/customer/app/(home)/__tests__/watch-stream.test.tsx` — customer viewer tests

## Story

As a customer,
I want to watch a live video stream from a merchant's kitchen while my order is being prepared,
So that I can see my food being made fresh, build trust in the merchant, and feel connected to local food culture.

## Acceptance Criteria

1. **[Merchant starts a stream]** Given a merchant is on their home screen, when they tap "بث مباشر" and grant camera + microphone permissions, then a live stream begins using their device camera; a "🔴 بث مباشر" indicator appears on the merchant card in all customer home screens in the same neighborhood.

2. **[Customer discovers active streams]** Given at least one merchant in the customer's neighborhood is live, when the customer opens the home screen, then a horizontally scrollable "مطابخ مباشرة 🔴" section appears above the categories row showing live merchant thumbnails.

3. **[Customer watches stream]** Given a customer taps a live merchant thumbnail, then a full-screen stream player opens showing: live video, merchant name, viewer count, and a "اطلب الآن" shortcut to the merchant's product page.

4. **[Stream ends gracefully]** Given a merchant ends their stream (tap "إنهاء البث") or the app backgrounds for >60 seconds, then the stream terminates; customers see "انتهى البث" placeholder and the live section is removed from home if no other streams are active.

5. **[Viewer count]** Given customers are watching a stream, then the viewer count shown to both the merchant and watching customers updates every 10 seconds.

6. **[Stream recording opt-out]** Given a merchant configures their stream, then an optional toggle "حفظ التسجيل" is shown; if disabled (default), streams are not saved — only live; if enabled, the last 24 hours of streams are available as VOD replay for customers.

7. **[Merchant stream history]** Given a merchant opens their profile, when they tap "بثوثي السابقة", then a list of past streams with date, duration, peak viewers, and orders placed during stream is shown.

8. **[Privacy & safety]** Given a stream is live, then customers cannot capture the stream within the app (screenshot prevention via `FLAG_SECURE` on Android / `allowsRecording = false` on iOS); a "بلّغ عن البث" report button is visible to customers.

## Tasks / Subtasks

- [ ] Task 1 — Shared types
  - [ ] `LiveStreamStatus`: `'idle' | 'live' | 'ended'`
  - [ ] `LiveStreamSession`: `{ id, merchantId, neighborhoodId, status, startedAt, endedAt?, viewerCount, saveRecording, streamToken }`
  - [ ] `LiveStreamThumbnail`: `{ merchantId, merchantName, streamId, viewerCount, thumbnailUrl? }`
  - [ ] Export from `packages/shared-types/src/live-stream.types.ts`

- [ ] Task 2 — DB schema
  - [ ] `LiveStreamSession` model: `id (uuid PK), merchantId (FK), neighborhoodId (FK), status (String), startedAt (DateTime), endedAt (DateTime?), peakViewers (Int @default(0)), totalOrdersDuringStream (Int @default(0)), saveRecording (Boolean @default(false)), agoraChannelId (String @unique), createdAt`
  - [ ] Run `pnpm prisma migrate dev --name add-live-stream-sessions`

- [ ] Task 3 — Backend: LiveStreamModule
  - [ ] Create `backend/api/src/modules/live-stream/`
  - [ ] `POST /api/v1/merchant/stream/start` (MerchantGuard) — create `LiveStreamSession`, generate Agora channel token via Agora Token Server SDK, return `{ streamId, agoraChannelId, agoraToken, appId }`
  - [ ] `PATCH /api/v1/merchant/stream/:id/end` (MerchantGuard) — set status → `ended`, `endedAt = now()`; emit Socket.IO event `stream:ended` to neighborhood room
  - [ ] `GET /api/v1/neighborhoods/:id/streams` (public) — list active streams in neighborhood with `viewerCount`
  - [ ] `POST /api/v1/stream/:id/join` (CustomerGuard) — generate customer Agora viewer token; increment viewer count (Redis `INCR stream:{id}:viewers`)
  - [ ] `POST /api/v1/stream/:id/leave` (CustomerGuard) — decrement viewer count (Redis `DECR`)
  - [ ] Socket.IO: emit `stream:started` / `stream:ended` to neighborhood Socket.IO room when stream status changes; clients use existing Socket.IO connection from order tracking
  - [ ] Cron job (every 10s): sync Redis viewer count → DB `peakViewers` if higher
  - [ ] Add `AGORA_APP_ID` and `AGORA_APP_CERTIFICATE` to env vars in `.env.example` and `deploy/docker-compose.yml`

- [ ] Task 4 — Merchant app UI
  - [ ] Create `apps/merchant/app/(home)/live-stream.tsx` — camera preview, "ابدأ البث" / "إنهاء البث" buttons, viewer count display, save-recording toggle
  - [ ] Add "بث مباشر" shortcut button on merchant home screen header
  - [ ] Create `apps/merchant/app/(home)/stream-history.tsx` — list of past sessions with stats
  - [ ] Install `react-native-agora` (Agora RTC SDK for React Native) in `apps/merchant`

- [ ] Task 5 — Customer app UI
  - [ ] Add `LiveStreamRow` component: horizontal FlatList of `LiveStreamThumbnail` cards with red pulsing dot; shows only when `streams.length > 0`
  - [ ] Insert `LiveStreamRow` into `apps/customer/app/(home)/index.tsx` above category chips
  - [ ] Create `apps/customer/app/(home)/watch-stream.tsx` — full-screen Agora viewer; merchant name header, viewer count, "اطلب الآن" floating button, report button; screenshot protection
  - [ ] Add `useNeighborhoodStreams` hook — `GET /neighborhoods/:id/streams` with 15s polling + Socket.IO `stream:started/ended` events for instant updates
  - [ ] Install `react-native-agora` in `apps/customer`

- [ ] Task 6 — Tests
  - [ ] Backend: `live-stream.service.spec.ts` — start stream creates session + Agora token; end stream sets ended; viewer count Redis incr/decr; Socket.IO emits on start/end
  - [ ] Backend: `live-stream.controller.spec.ts` — `GET /neighborhoods/:id/streams` returns only live sessions
  - [ ] Merchant app: `live-stream.test.tsx` — start/end button states; viewer count displays
  - [ ] Customer app: `watch-stream.test.tsx` — renders player with merchant name; "اطلب الآن" navigates to merchant; report button visible

## Dev Notes

### Architecture Guardrails
- Use **Agora.io** RTC SDK for video streaming — battle-tested in MENA region, supports Arabic markets, has React Native SDK. Alternative: `livekit.io` (open-source, self-hostable). Agora is recommended for MVP due to managed infrastructure.
- **Agora Token Server**: Use the official Agora token generation library (`agora-token` npm package) in NestJS — do NOT expose `AGORA_APP_CERTIFICATE` to the client.
- Viewer tokens have 1-hour expiry; renew silently before expiry using `POST /stream/:id/join` again.
- Screenshot prevention: React Native's `react-native-flag-secure` for Android `FLAG_SECURE`; iOS `UIScreen.main.isRecording` check is not available — use `react-native-prevent-screenshot` package.
- Stream discovery uses Socket.IO neighborhood rooms (already created for order tracking in Epic 4). Emit `stream:started` when a merchant goes live — customers auto-add the thumbnail without polling delay.
- `saveRecording = true` requires Agora Cloud Recording — add as a phase-2 enhancement to this story if Agora Cloud Recording is enabled on the account. For MVP, only live streaming (no VOD).
- Agora channels are named `hamama-stream-{streamId}` — ensure uniqueness via UUID streamId.
- `totalOrdersDuringStream`: increment in `OrdersService.createOrder()` if a `LiveStreamSession` is `live` for that merchant at order time.

### Existing Codebase Context
- Socket.IO gateway: `backend/api/src/modules/gateway/` (created in Epic 4 for real-time order events)
- Neighborhood rooms in Socket.IO: already partitioned by `neighborhoodId` for order tracking
- Customer home screen: `apps/customer/app/(home)/index.tsx`
- Merchant home: `apps/merchant/app/(home)/index.tsx`

### References
- [Source: _bmad-output/planning-artifacts/prd.md#Vision — Future (2027+)]
- [Source: _bmad-output/brainstorming/brainstorming-session-2026-04-01-17-05.md]

## Dev Agent Record

### Agent Model Used
_to be filled_

### Debug Log References
_to be filled_

### Completion Notes List
_to be filled_
