# Story 4.5: Real-Time Order Status Tracking

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a customer,
I want to see my order's current status and ETA range at all times during delivery,
so that I never wonder where my order is and feel calm while waiting.

## Acceptance Criteria

1. **[Stepper display]** Given a customer opens the order tracking screen for a confirmed (non-cancelled, non-pending) order, a custom `OrderStatusTracker` widget renders a 4-step stepper: **بيتحضر → اتشال → في الطريق → وصل**. The current active step is highlighted with Terracotta Gold (`#C17D3C`). Completed steps show a filled checkmark. An ETA range is displayed below the stepper as `"١٥–٢٥ دقيقة"` — always a range, never a single precise minute. The entire stepper section has `accessibilityLabel` describing the current status in plain Arabic.

2. **[Status-to-step mapping]** The 4 UI steps map to backend `OrderStatus` values as follows:
   - **Step 1 — بيتحضر** (Preparing): `status === 'accepted' || status === 'preparing'`
   - **Step 2 — اتشال** (Picked by driver): `status === 'ready'`
   - **Step 3 — في الطريق** (En route): `status === 'picked_up'`
   - **Step 4 — وصل** (Arrived): `status === 'delivered'`
   - `status === 'pending'` shows Step 1 as active (order confirmed, merchant not yet accepted)
   - `status === 'cancelled'` shows an error state with Warm Red (`#C0392B`) and text `"تم إلغاء الطلب"`

3. **[REST tracking endpoint]** `GET /api/v1/orders/:orderId/tracking` is Customer-authenticated, validates order ownership (`order.customerId === req.user.uid`) returning 404 if not found or not owned. Returns:
   ```json
   {
     "data": {
       "orderId": "uuid",
       "status": "preparing",
       "etaMin": 15,
       "etaMax": 25,
       "updatedAt": "ISO8601",
       "driverName": null,
       "driverPhoto": null,
       "neighborhoodId": "uuid"
     }
   }
   ```
   `driverName` and `driverPhoto` are `null` until `status === 'picked_up'` (Epic 6/7 will populate; scaffold the fields now). Response shape is always wrapped as `{ data: T }` per API convention.

4. **[Socket.IO gateway setup]** `OrdersGateway` is created at `/orders` namespace (`@WebSocketGateway({ namespace: 'orders', cors: { origin: '*' } })`). On receiving a `join:order` event (`{ orderId: string }`), the gateway calls `socket.join(\`order:${orderId}\`)` — adding the customer's socket to that order's room. The gateway is provided inside `OrdersModule`. No authentication is enforced on the gateway itself at MVP (the customer already authenticated via Firebase to get the `orderId`).

5. **[Socket.IO status event]** When an order's status changes anywhere in the `OrdersService`, the service calls `ordersGateway.emitStatusChanged(orderId, fromStatus, toStatus)` which broadcasts an `order:status_changed` payload to room `order:{orderId}`:
   ```json
   {
     "eventId": "uuid-v4",
     "timestamp": "ISO8601",
     "neighborhoodId": "uuid",
     "orderId": "uuid",
     "fromStatus": "accepted",
     "toStatus": "preparing"
   }
   ```
   The customer's `OrderStatusTracker` receives this event and updates its stepper within 5 seconds without any manual refresh. A smooth step-advance animation plays (using React Native `Animated.timing`, 300ms, `easeInOut`).

6. **[Push notification on status change]** When an order status changes to any of `accepted`, `ready`, `picked_up`, or `delivered`, the `OrdersService` calls `FcmService.sendToToken(customer.fcmToken, title, body)` with these Arabic messages:
   | `toStatus`  | `title`                        | `body`                              |
   |-------------|--------------------------------|-------------------------------------|
   | `accepted`  | `"حمامة 🕊️"`                   | `"التاجر قبل أوردرك! بيتحضر دلوقتي"` |
   | `ready`     | `"حمامة 🕊️"`                   | `"الأوردر جاهز — السائق في الطريق"`` |
   | `picked_up` | `"حمامة 🕊️"`                   | `"السائق اتشال أوردرك وفي الطريق ليك!"` |
   | `delivered` | `"وصل أوردرك! 🎉"`              | `"استلّم أوردرك وقيّم تجربتك"` |
   The FCM notification includes a `data` field: `{ type: 'order_status_changed', orderId: '<uuid>' }` for deep-link navigation. If the customer has no FCM token, the send is skipped gracefully (no exception — matches existing FcmService pattern from Story 2.4).

7. **[Background notification → deep link navigation]** When the app receives the FCM push notification while in the background and the customer taps it, Expo Router navigates to `/(home)/order/[id]` with `params.id = orderId` from the notification `data` field. This is handled in `apps/customer/app/_layout.tsx` via `Notifications.addNotificationResponseReceivedListener`. Tapping a notification for an already-delivered order still navigates to the order detail screen (no conditional block).

8. **[3G / slow connection — polling fallback]** The `useOrderTracking` hook polls `GET /api/v1/orders/:orderId/tracking` every **30 seconds** using TanStack Query `refetchInterval: 30_000`. Socket.IO is attempted first; if the connection fails or the socket disconnects, polling continues automatically as the fallback. The screen renders within 3 seconds using the last cached tracking response from TanStack Query. A `staleTime: 0` is set so every poll triggers a re-render if data changed.

## Tasks / Subtasks

### Task 1 — shared-types: Add `OrderTrackingResponse` (AC: 3, 5)

- [ ] 1.1 Create `packages/shared-types/src/tracking.types.ts`:
  ```typescript
  import type { OrderStatus } from './order.types'

  export interface OrderTrackingResponse {
    orderId: string
    status: OrderStatus
    etaMin: number          // always a range, never single minute
    etaMax: number
    updatedAt: string       // ISO 8601
    neighborhoodId: string
    driverName: string | null   // null until picked_up
    driverPhoto: string | null  // null until picked_up (signed URL)
  }
  ```
- [ ] 1.2 Export `OrderTrackingResponse` from `packages/shared-types/src/index.ts`:
  ```typescript
  // Tracking — Story 4.5
  export type { OrderTrackingResponse } from './tracking.types'
  ```
- [ ] 1.3 Run `pnpm --filter @hamama/shared-types build` to validate compilation before proceeding.

---

### Task 2 — Backend service: `getOrderTracking()` method (AC: 3)

- [ ] 2.1 In `backend/api/src/modules/orders/orders.service.ts`, add import:
  ```typescript
  import type { OrderTrackingResponse } from '@hamama/shared-types'
  ```
- [ ] 2.2 Add `getOrderTracking(orderId: string, customerId: string): Promise<OrderTrackingResponse>` method:
  ```typescript
  async getOrderTracking(
    orderId: string,
    customerId: string,
  ): Promise<OrderTrackingResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        customerId: true,
        neighborhoodId: true,
        updatedAt: true,
        driverId: true,
      },
    })

    if (!order || order.customerId !== customerId) {
      throw new NotFoundException({ message: 'Order not found', code: 'ORDER_NOT_FOUND' })
    }

    // TODO Story 6/7: fetch driverName + driverPhoto when driverId present
    return {
      orderId: order.id,
      status: order.status as OrderStatus,
      etaMin: ETA_MINUTES.min,
      etaMax: ETA_MINUTES.max,
      updatedAt: order.updatedAt.toISOString(),
      neighborhoodId: order.neighborhoodId,
      driverName: null,
      driverPhoto: null,
    }
  }
  ```
  Note: `ETA_MINUTES` constant already exists in `orders.service.ts` (`{ min: 20, max: 35 }`). Import `OrderStatus` from `@hamama/shared-types` for the cast.

---

### Task 3 — Backend controller: `GET /api/v1/orders/:orderId/tracking` (AC: 3)

- [ ] 3.1 In `backend/api/src/modules/orders/orders.controller.ts`, add:
  ```typescript
  /**
   * GET /api/v1/orders/:orderId/tracking
   * Returns live tracking state for an order.
   * Story 4.5 AC3.
   */
  @Get('orders/:orderId/tracking')
  @UseGuards(CustomerGuard)
  async getOrderTracking(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.ordersService.getOrderTracking(orderId, req.user.uid)
    return { data }
  }
  ```
- [ ] 3.2 Update the JSDoc header comment at the top of `orders.controller.ts` to document the new endpoint:
  ```
  * GET  /api/v1/orders/:orderId/tracking               — Live tracking state (Story 4.5)
  ```

---

### Task 4 — Backend: Create `OrdersGateway` (AC: 4, 5)

- [ ] 4.1 Install required NestJS WebSocket packages (if not yet installed — verify `package.json` first):
  ```bash
  pnpm --filter "@hamama/backend-api" add @nestjs/websockets @nestjs/platform-socket.io socket.io
  ```
- [ ] 4.2 Create `backend/api/src/modules/orders/orders.gateway.ts`:
  ```typescript
  import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    MessageBody,
    ConnectedSocket,
    OnGatewayInit,
  } from '@nestjs/websockets'
  import { Logger } from '@nestjs/common'
  import { Server, Socket } from 'socket.io'
  import { v4 as uuidv4 } from 'uuid'
  import type { OrderStatusChangedEvent, OrderStatus } from '@hamama/shared-types'

  @WebSocketGateway({ namespace: 'orders', cors: { origin: '*' } })
  export class OrdersGateway implements OnGatewayInit {
    @WebSocketServer()
    private server!: Server

    private readonly logger = new Logger(OrdersGateway.name)

    afterInit(): void {
      this.logger.log('OrdersGateway initialized — namespace: /orders')
    }

    /**
     * Customer joins order room to receive real-time status events.
     * Payload: { orderId: string }
     * No auth check here — orderId is a UUID; security is at REST layer.
     */
    @SubscribeMessage('join:order')
    handleJoinOrder(
      @MessageBody() data: { orderId: string },
      @ConnectedSocket() client: Socket,
    ): void {
      const room = `order:${data.orderId}`
      void client.join(room)
      this.logger.log(`Socket ${client.id} joined room ${room}`)
      client.emit('joined:order', { room })
    }

    /**
     * Broadcast order status change to all clients in the order room.
     * Called from OrdersService whenever status transitions.
     */
    emitStatusChanged(
      orderId: string,
      fromStatus: OrderStatus,
      toStatus: OrderStatus,
      neighborhoodId: string,
    ): void {
      const event: OrderStatusChangedEvent = {
        eventId: uuidv4(),
        timestamp: new Date().toISOString(),
        neighborhoodId,
        orderId,
        fromStatus,
        toStatus,
        changedBy: 'system',
      }
      this.server.to(`order:${orderId}`).emit('order:status_changed', event)
      this.logger.log(`Emitted order:status_changed for ${orderId}: ${fromStatus} → ${toStatus}`)
    }
  }
  ```
- [ ] 4.3 Update `backend/api/src/modules/orders/orders.module.ts` to register the gateway:
  ```typescript
  import { Module } from '@nestjs/common'
  import { OrdersController } from './orders.controller'
  import { OrdersService } from './orders.service'
  import { OrdersGateway } from './orders.gateway'
  import { PrismaModule } from '../../prisma/prisma.module'
  import { FirebaseModule } from '../../firebase/firebase.module'

  @Module({
    imports: [PrismaModule, FirebaseModule],
    controllers: [OrdersController],
    providers: [OrdersService, OrdersGateway],
    exports: [OrdersService, OrdersGateway],
  })
  export class OrdersModule {}
  ```
- [ ] 4.4 Inject `OrdersGateway` into `OrdersService` constructor:
  ```typescript
  // Add to OrdersService constructor (use forwardRef if circular):
  constructor(
    private readonly prisma: PrismaService,
    private readonly fcmService: FcmService,
    @Optional() private readonly ordersGateway?: OrdersGateway,
  ) {}
  ```
  Use `@Optional()` from `@nestjs/common` to avoid DI failures in unit tests where the gateway is not mocked.

---

### Task 5 — Backend: `notifyOrderStatusChanged()` helper in OrdersService (AC: 5, 6)

- [ ] 5.1 Add a private helper to `orders.service.ts` that fires both Socket.IO + FCM on any status change:
  ```typescript
  /**
   * Fires Socket.IO status event + FCM push notification on every order status transition.
   * Call this from any service method that updates order status.
   */
  private async notifyOrderStatusChanged(
    orderId: string,
    fromStatus: OrderStatus,
    toStatus: OrderStatus,
    neighborhoodId: string,
    customerFcmToken: string | null | undefined,
  ): Promise<void> {
    // 1. Socket.IO broadcast
    this.ordersGateway?.emitStatusChanged(orderId, fromStatus, toStatus, neighborhoodId)

    // 2. FCM push notification (only for customer-visible transitions)
    const FCM_MESSAGES: Partial<Record<OrderStatus, { title: string; body: string }>> = {
      accepted:  { title: 'حمامة 🕊️', body: 'التاجر قبل أوردرك! بيتحضر دلوقتي' },
      ready:     { title: 'حمامة 🕊️', body: 'الأوردر جاهز — السائق في الطريق' },
      picked_up: { title: 'حمامة 🕊️', body: 'السائق اتشال أوردرك وفي الطريق ليك!' },
      delivered: { title: 'وصل أوردرك! 🎉', body: 'استلّم أوردرك وقيّم تجربتك' },
    }

    const msg = FCM_MESSAGES[toStatus]
    if (msg && customerFcmToken) {
      await this.fcmService.sendToToken(customerFcmToken, msg.title, msg.body)
    }
  }
  ```
- [ ] 5.2 In the `cancelOrder()` method (already implemented for Story 4.4), call `notifyOrderStatusChanged` after successful cancellation so the Socket.IO room is updated:
  ```typescript
  await this.notifyOrderStatusChanged(orderId, 'pending', 'cancelled', order.neighborhoodId, customer?.fcmToken)
  ```
  Fetch customer `fcmToken` with a one-line Prisma query: `const customer = await this.prisma.user.findUnique({ where: { id: customerId }, select: { fcmToken: true } })`.

  **Note for developer**: Status change endpoints (`merchant/accept`, `driver/pickup`, `driver/deliver`) are implemented in Epics 5 & 6. This `notifyOrderStatusChanged` helper should be called from those services when they are created. For now, call it from `cancelOrder` as a smoke test.

- [ ] 5.3 Import `OrderStatus` from `@hamama/shared-types` in `orders.service.ts` if not already imported (check existing imports).

---

### Task 6 — api-client: Add tracking + socket helpers (AC: 3, 7)

- [ ] 6.1 In `packages/api-client/src/index.ts`, add an authenticated GET helper (if not already present):
  ```typescript
  async function getAuthenticated<T>(path: string, idToken: string): Promise<T> {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: 'GET',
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
  ```
  Check if `getAuthenticated` already exists (look for it at the top of api-client/src/index.ts) — add only if missing.

- [ ] 6.2 Add tracking endpoint function (after the digital payments section):
  ```typescript
  // ─── Order Tracking — Story 4.5 ───────────────────────────────────────────────
  import type { OrderTrackingResponse } from '@hamama/shared-types'

  /**
   * Get live tracking state for an order.
   * Used for initial load and polling fallback (every 30s).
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
  ```

---

### Task 7 — Customer App: `useOrderTracking` hook (AC: 8, 4)

- [ ] 7.1 Create `apps/customer/hooks/useOrderTracking.ts`:
  ```typescript
  /**
   * useOrderTracking — Story 4.5
   *
   * Provides live order tracking with:
   * - Polling every 30s via TanStack Query (always active — WebSocket fallback)
   * - Socket.IO subscription for instant updates (< 5s on status change)
   *
   * Architecture: REST polling is the primary source of truth.
   * Socket.IO events trigger immediate cache invalidation for instant UI update.
   */
  import { useEffect, useRef } from 'react'
  import { useQuery, useQueryClient } from '@tanstack/react-query'
  import { getAuth } from 'firebase/auth'
  import { io, Socket } from 'socket.io-client'
  import { getOrderTracking } from '@hamama/api-client'
  import { ORDER_KEYS } from '../constants/query-keys'
  import type { OrderTrackingResponse, OrderStatusChangedEvent } from '@hamama/shared-types'

  const SOCKET_URL = process.env['EXPO_PUBLIC_API_URL']?.replace('/api/v1', '') ?? 'http://localhost:3000'
  const POLL_INTERVAL_MS = 30_000

  export function useOrderTracking(orderId: string | undefined) {
    const queryClient = useQueryClient()
    const socketRef = useRef<Socket | null>(null)

    // ── Polling via TanStack Query ────────────────────────────────────────────
    const query = useQuery<OrderTrackingResponse>({
      queryKey: ORDER_KEYS.tracking(orderId ?? ''),
      queryFn: async () => {
        const user = getAuth().currentUser
        if (!user) throw new Error('Not authenticated')
        const idToken = await user.getIdToken()
        return getOrderTracking(idToken, orderId!)
      },
      enabled: !!orderId,
      refetchInterval: POLL_INTERVAL_MS,
      staleTime: 0,
    })

    // ── Socket.IO subscription ────────────────────────────────────────────────
    useEffect(() => {
      if (!orderId) return

      const socket = io(`${SOCKET_URL}/orders`, {
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 3,
        timeout: 5000,
      })
      socketRef.current = socket

      socket.on('connect', () => {
        socket.emit('join:order', { orderId })
      })

      socket.on('order:status_changed', (event: OrderStatusChangedEvent) => {
        if (event.orderId !== orderId) return
        // Invalidate cache → triggers immediate re-poll for fresh data
        void queryClient.invalidateQueries({ queryKey: ORDER_KEYS.tracking(orderId) })
      })

      socket.on('connect_error', () => {
        // Polling continues automatically — no user-facing error for socket failure
      })

      return () => {
        socket.disconnect()
        socketRef.current = null
      }
    }, [orderId, queryClient])

    return query
  }
  ```

- [ ] 7.2 Add `ORDER_KEYS.tracking` factory to `apps/customer/constants/query-keys.ts`:
  ```typescript
  // (inside the existing ORDER_KEYS object, add after `detail`:)
  /** Live tracking state — Story 4.5 */
  tracking: (orderId: string) => ['orders', 'tracking', orderId] as const,
  ```
- [ ] 7.3 Install `socket.io-client` in the customer app if not present:
  ```bash
  pnpm --filter "@hamama/customer" add socket.io-client
  ```
  Verify it's not already in `apps/customer/package.json` before running.

---

### Task 8 — Customer App: `OrderStatusTracker` component (AC: 1, 2)

- [ ] 8.1 Create `apps/customer/components/OrderStatusTracker.tsx`:
  ```typescript
  /**
   * OrderStatusTracker — Story 4.5
   *
   * 4-step order status stepper:
   * بيتحضر → اتشال → في الطريق → وصل
   *
   * Uses Hamama design tokens. Animates step advance on status change.
   * Per UX spec (ux-design-specification.md line 824-833).
   */
  import React, { useEffect, useRef } from 'react'
  import { View, Text, Animated, StyleSheet } from 'react-native'
  import { lightColors as colors, spacing } from '@hamama/ui'
  import type { OrderStatus } from '@hamama/shared-types'

  const STEPS: { label: string; statuses: OrderStatus[] }[] = [
    { label: 'بيتحضر',    statuses: ['pending', 'accepted', 'preparing'] },
    { label: 'اتشال',     statuses: ['ready'] },
    { label: 'في الطريق', statuses: ['picked_up'] },
    { label: 'وصل',       statuses: ['delivered'] },
  ]

  function getActiveStepIndex(status: OrderStatus): number {
    if (status === 'cancelled') return -1
    for (let i = STEPS.length - 1; i >= 0; i--) {
      if (STEPS[i]!.statuses.includes(status)) return i
    }
    return 0
  }

  interface Props {
    status: OrderStatus
    etaMin: number
    etaMax: number
  }

  export function OrderStatusTracker({ status, etaMin, etaMax }: Props) {
    const activeIndex = getActiveStepIndex(status)
    const scaleAnim = useRef(new Animated.Value(1)).current

    // Animate on status change
    useEffect(() => {
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 1.12, duration: 150, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 1, duration: 150, useNativeDriver: true }),
      ]).start()
    }, [status, scaleAnim])

    if (status === 'cancelled') {
      return (
        <View style={styles.cancelledContainer}>
          <Text style={styles.cancelledText}>تم إلغاء الطلب</Text>
        </View>
      )
    }

    const accessibilityLabel = `حالة الطلب: ${STEPS[activeIndex]?.label ?? status}. الوقت المتوقع للتوصيل بين ${etaMin} و ${etaMax} دقيقة`

    return (
      <View
        style={styles.container}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="progressbar"
      >
        {/* Stepper row */}
        <View style={styles.stepperRow}>
          {STEPS.map((step, index) => {
            const isCompleted = index < activeIndex
            const isActive = index === activeIndex
            const isLast = index === STEPS.length - 1

            return (
              <React.Fragment key={step.label}>
                {/* Step dot */}
                <Animated.View
                  style={[
                    styles.stepDot,
                    isCompleted && styles.stepDotCompleted,
                    isActive && styles.stepDotActive,
                    isActive && { transform: [{ scale: scaleAnim }] },
                    !isCompleted && !isActive && styles.stepDotInactive,
                  ]}
                >
                  {isCompleted ? (
                    <Text style={styles.checkmark}>✓</Text>
                  ) : (
                    <Text style={isActive ? styles.stepNumberActive : styles.stepNumberInactive}>
                      {index + 1}
                    </Text>
                  )}
                </Animated.View>

                {/* Connector line */}
                {!isLast && (
                  <View
                    style={[
                      styles.connector,
                      index < activeIndex && styles.connectorCompleted,
                    ]}
                  />
                )}
              </React.Fragment>
            )
          })}
        </View>

        {/* Step labels */}
        <View style={styles.labelsRow}>
          {STEPS.map((step, index) => (
            <Text
              key={step.label}
              style={[
                styles.stepLabel,
                index === activeIndex && styles.stepLabelActive,
                index < activeIndex && styles.stepLabelCompleted,
              ]}
              numberOfLines={1}
            >
              {step.label}
            </Text>
          ))}
        </View>

        {/* ETA */}
        {status !== 'delivered' && (
          <View style={styles.etaContainer}>
            <Text style={styles.etaLabel}>الوقت المتوقع للتوصيل</Text>
            <Text style={styles.etaValue}>{etaMin}–{etaMax} دقيقة</Text>
          </View>
        )}
      </View>
    )
  }

  const styles = StyleSheet.create({
    container: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: spacing.md,
      marginVertical: spacing.sm,
    },
    stepperRow: {
      flexDirection: 'row-reverse', // RTL — rightmost step = Step 1
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepDot: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 44, // 44dp touch target (NFR-05.3)
      minHeight: 44,
    },
    stepDotActive: {
      backgroundColor: colors.terracottaGold,         // #C17D3C
    },
    stepDotCompleted: {
      backgroundColor: colors.deepOlive,              // #5C6B3A
    },
    stepDotInactive: {
      backgroundColor: colors.textSecondary + '33',   // muted
      borderWidth: 1,
      borderColor: colors.textSecondary,
    },
    checkmark: {
      color: '#FFFFFF',
      fontWeight: '700',
      fontSize: 16,
    },
    stepNumberActive: {
      color: '#FFFFFF',
      fontWeight: '700',
      fontSize: 14,
    },
    stepNumberInactive: {
      color: colors.textSecondary,
      fontWeight: '400',
      fontSize: 14,
    },
    connector: {
      flex: 1,
      height: 2,
      backgroundColor: colors.textSecondary + '33',
      marginHorizontal: 4,
    },
    connectorCompleted: {
      backgroundColor: colors.deepOlive,
    },
    labelsRow: {
      flexDirection: 'row-reverse', // RTL
      justifyContent: 'space-between',
      marginTop: spacing.xs,
    },
    stepLabel: {
      fontSize: 12,
      color: colors.textSecondary,
      textAlign: 'center',
      flex: 1,
      fontFamily: 'Tajawal_400Regular',
    },
    stepLabelActive: {
      color: colors.terracottaGold,
      fontFamily: 'Tajawal_700Bold',
    },
    stepLabelCompleted: {
      color: colors.deepOlive,
    },
    etaContainer: {
      marginTop: spacing.md,
      alignItems: 'center',
    },
    etaLabel: {
      fontSize: 12,
      color: colors.textSecondary,
      fontFamily: 'Tajawal_400Regular',
    },
    etaValue: {
      fontSize: 20,
      color: colors.textPrimary,
      fontFamily: 'Tajawal_700Bold',
      marginTop: 2,
    },
    cancelledContainer: {
      backgroundColor: '#C0392B22',
      borderRadius: 12,
      padding: spacing.md,
      alignItems: 'center',
    },
    cancelledText: {
      color: '#C0392B',
      fontFamily: 'Tajawal_700Bold',
      fontSize: 16,
    },
  })
  ```

---

### Task 9 — Customer App: Update `order/[id].tsx` (AC: 1, 2, 4)

- [ ] 9.1 In `apps/customer/app/(home)/order/[id].tsx`, replace the import of `useOrderDetail` with `useOrderTracking`:
  ```typescript
  // Remove:
  // import { useOrderDetail } from '../../../hooks/useOrderDetail'
  // Add:
  import { useOrderTracking } from '../../../hooks/useOrderTracking'
  import { OrderStatusTracker } from '../../../components/OrderStatusTracker'
  ```
  **Note**: `useOrderDetail` is still needed for the order items and COD details (existing functionality). Keep both imports — use `useOrderDetail` for items/cancel, `useOrderTracking` for the status stepper only.

- [ ] 9.2 Add `useOrderTracking` call alongside the existing `useOrderDetail`:
  ```typescript
  const { data: tracking, isLoading: trackingLoading } = useOrderTracking(id)
  const { data: order, isLoading: orderLoading } = useOrderDetail(id)
  ```

- [ ] 9.3 Replace the current `statusCard` View (shows "حالة الطلب" + plain text label) with the `OrderStatusTracker` component:
  ```tsx
  {/* Order Status Tracker — Story 4.5 */}
  {tracking ? (
    <OrderStatusTracker
      status={tracking.status}
      etaMin={tracking.etaMin}
      etaMax={tracking.etaMax}
    />
  ) : (
    <View style={styles.statusCard}>
      <Text style={styles.statusLabel}>حالة الطلب</Text>
      <Text style={styles.statusValue}>{STATUS_LABELS[order?.status ?? ''] ?? '...'}</Text>
    </View>
  )}
  ```

- [ ] 9.4 Update JSDoc header of `order/[id].tsx`:
  ```typescript
  /**
   * Order Detail / Tracking Screen — Story 4.2 AC4 + Story 4.4 + Story 4.5
   *
   * Shows real-time OrderStatusTracker (4-step stepper) + order items + COD badge.
   * Real-time updates via useOrderTracking (Socket.IO + 30s polling fallback).
   */
  ```

---

### Task 10 — Customer App: FCM deep link handler in `_layout.tsx` (AC: 7)

- [ ] 10.1 In `apps/customer/app/_layout.tsx`, add notification response listener for deep linking:
  ```typescript
  import * as Notifications from 'expo-notifications'
  import { useRouter } from 'expo-router'
  import { useEffect } from 'react'
  
  // Inside _layout component:
  const router = useRouter()

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as {
        type?: string
        orderId?: string
      }
      if (data?.type === 'order_status_changed' && data?.orderId) {
        router.push(`/(home)/order/${data.orderId}`)
      }
    })
    return () => subscription.remove()
  }, [router])
  ```
  **Check first**: If `_layout.tsx` already has a `Notifications.addNotificationResponseReceivedListener` (from a previous story), add the `order_status_changed` case inside the existing handler — do not duplicate the listener.

- [ ] 10.2 Ensure `expo-notifications` is in `apps/customer/package.json`. It was added in Story 2.1 (OTP). If missing: `pnpm --filter "@hamama/customer" add expo-notifications`.

---

### Task 11 — Unit tests: `orders.gateway.spec.ts` + `orders-tracking.service.spec.ts` (AC: 3, 4, 5, 6)

- [ ] 11.1 Create `backend/api/src/modules/orders/__tests__/orders.gateway.spec.ts`:
  ```typescript
  // Test: join:order handler → socket.join called with 'order:{orderId}'
  // Test: emitStatusChanged → server.to(room).emit called with correct OrderStatusChangedEvent shape
  // Test: emitStatusChanged when gateway not initialized (server is null) → no crash
  ```
  Use NestJS testing (`@nestjs/testing`) + mock Socket.IO server. Follow pattern of existing `orders.service.spec.ts`.

- [ ] 11.2 Create `backend/api/src/modules/orders/__tests__/orders-tracking.service.spec.ts`:
  ```typescript
  // Test: getOrderTracking — valid order owned by customer → returns OrderTrackingResponse with correct fields
  // Test: getOrderTracking — order not found → throws NotFoundException with code ORDER_NOT_FOUND
  // Test: getOrderTracking — order found but customerId mismatch → throws NotFoundException (security: no leaking order IDs)
  // Test: getOrderTracking — returned driverName/driverPhoto are null (until Story 7)
  // Test: notifyOrderStatusChanged — calls ordersGateway.emitStatusChanged + fcmService.sendToToken for 'accepted' status
  // Test: notifyOrderStatusChanged — fcmService NOT called for 'preparing' status (not in FCM_MESSAGES)
  ```
  Mock `PrismaService`, `FcmService`, and `OrdersGateway`.

---

## Dev Notes

### Architecture Patterns

- **Hybrid real-time**: REST polling (TanStack Query `refetchInterval: 30_000`) is the always-on baseline. Socket.IO is a progressive enhancement for instant updates. If socket fails, the customer sees status within ≤30 seconds — acceptable for MVP. [Source: architecture.md Decision 2, line 286; epics.md UX-DR8 line 219]
- **WebSocketGateway namespace**: `/orders` — matches architecture.md pattern `@WebSocketGateway({ namespace: 'orders', cors: true })`. Never mix REST and WebSocket responsibilities. [Source: architecture.md Decision 2, line 452]
- **`uuid` package**: Use `v4` from `uuid` for `eventId` generation in the gateway. The `uuid` package is already a dependency (used elsewhere in the project). Import: `import { v4 as uuidv4 } from 'uuid'`.
- **Circular dependency concern**: `OrdersService` ↔ `OrdersGateway` potential circular dependency. Resolve with `@Optional()` decorator on the gateway injection in service, or use `forwardRef(() => OrdersGateway)` if NestJS reports a circular dep. `@Optional()` is simpler for MVP.
- **`OrderStatus` cast in service**: Prisma returns `string` for the status field. Cast: `order.status as OrderStatus`. The CHECK constraint at DB level ensures validity. [Source: architecture.md DB schema lines ~280]
- **REST response wrapping**: `return { data }` — all API responses are wrapped. Never return raw object. [Source: architecture.md line ~420]
- **Poll interval**: 30 seconds is explicitly specified by UX spec for MVP: "updates via polling every 30 seconds for MVP". [Source: ux-design-specification.md line 827; epics.md line 1028]

### Socket.IO Client — React Native / Expo

- Use `socket.io-client` (not `react-native-socket.io` or any other wrapper). The `socket.io-client` package works with Expo SDK 54 + Metro bundler. No polyfills needed.
- Prefer `transports: ['websocket', 'polling']` — not just `websocket` — to ensure fallback on some Android devices with strict firewall rules.
- Do NOT use `autoConnect: true` without being in a component lifecycle — always connect inside `useEffect` and disconnect on cleanup to prevent ghost connections.

### UX Spec Alignment

- **Stepper direction**: RTL layout — Step 1 ("بيتحضر") is on the RIGHT, Step 4 ("وصل") on the LEFT. Use `flexDirection: 'row-reverse'` so the Arabic reading order (right-to-left) matches the logical order. [Source: ux-design-specification.md — RTL configuration, NFR-05.4]
- **Terracotta Gold** for active step: `#C17D3C`. **Deep Olive** for completed steps: `#5C6B3A`. [Source: ux-design-specification.md Color System table]
- **ETA always a range**: Never show "١٥ دقيقة". Always "١٥–٢٥ دقيقة". Backend returns `etaMin` and `etaMax` separately. [Source: epics.md Story 4.5 AC1: "never a precise single minute"]
- **Step animation**: 300ms smooth transition when step advances. `Animated.timing` with `easeInOut`. Not a jump — scale pulse on the active dot. [Source: epics.md Story 4.5 AC2: "smooth animation"]
- **Minimum touch targets**: 44×44pt minimum, 48×48dp minimum per NFR-05.3. The step dot has `minWidth: 44, minHeight: 44` in the stylesheet.
- **`delivered` state**: Hide the ETA section when delivered — order has arrived, ETA is irrelevant.

### Project Structure Notes

**New files to create:**
- `packages/shared-types/src/tracking.types.ts`
- `backend/api/src/modules/orders/orders.gateway.ts`
- `backend/api/src/modules/orders/__tests__/orders.gateway.spec.ts`
- `backend/api/src/modules/orders/__tests__/orders-tracking.service.spec.ts`
- `apps/customer/components/OrderStatusTracker.tsx`
- `apps/customer/hooks/useOrderTracking.ts`

**Files to modify:**
- `packages/shared-types/src/index.ts` — export `OrderTrackingResponse`
- `packages/api-client/src/index.ts` — add `getOrderTracking()` + `getAuthenticated()` helper
- `backend/api/src/modules/orders/orders.service.ts` — add `getOrderTracking()` + `notifyOrderStatusChanged()`
- `backend/api/src/modules/orders/orders.controller.ts` — add tracking endpoint
- `backend/api/src/modules/orders/orders.module.ts` — register `OrdersGateway`
- `apps/customer/constants/query-keys.ts` — add `ORDER_KEYS.tracking`
- `apps/customer/app/(home)/order/[id].tsx` — integrate `OrderStatusTracker` + `useOrderTracking`
- `apps/customer/app/_layout.tsx` — add FCM deep link handler

**No new NestJS modules needed** — `OrdersGateway` lives inside the existing `OrdersModule`. No changes to `app.module.ts` required if `OrdersModule` is already registered.

### Shared-types Build Order

After modifying `packages/shared-types`, always run before the backend or api-client:
```bash
pnpm --filter @hamama/shared-types build
```
[Source: architecture.md Implementation Sequence line 372]

### Pre-existing Patterns to Reuse

- `FcmService.sendToToken()` pattern (already in `fcm.service.ts`) — graceful null token handling matches Story 2.4 pattern.
- `ORDER_KEYS.detail(orderId)` in `query-keys.ts` — add `tracking` key following the same factory pattern.
- `useOrderDetail` hook in `hooks/useOrderDetail.ts` — `useOrderTracking` follows the same TanStack Query `useQuery` shape.
- `@Optional()` decorator from `@nestjs/common` — used in other services to avoid DI failures in tests.

### Potential Prisma Schema Gap

The `users` table may not have an `fcmToken` column yet (added in Story 2.4 for merchants). Verify `prisma/schema.prisma` has `fcmToken String?` on the `User` model. If missing:
```prisma
model User {
  // ...existing fields
  fcmToken  String?  // FCM device token for push notifications — nullable
}
```
Add and run `npx prisma migrate dev --name add_user_fcm_token` if not present.

### What This Story Does NOT Implement

- Driver location tracking on a map (not in MVP scope for customers — text-based status only per UX spec)
- `driverName` / `driverPhoto` population in the tracking response (Epic 7 — Story 7.1)
- Merchant accept/ready endpoints (Epic 5)
- Driver pickup/deliver endpoints (Epic 6)
- Admin monitoring dashboard (Epic 9)
- WebSocket authentication (MVP deferred — orderId is a UUID and non-guessable; auth at REST layer is sufficient for MVP)

### Testing Standards

- Unit tests (Jest) — follow patterns of `cancel-order.service.spec.ts` and `orders.service.spec.ts`
- No E2E tests for this story — WebSocket E2E requires a running server, deferred to integration test sprint
- Mock `PrismaService` using `jest.fn()` on all methods
- Mock `FcmService` — ensure `sendToToken` is a `jest.fn()` returning `Promise.resolve(true)`
- Mock `OrdersGateway` — use a simple mock object with `emitStatusChanged: jest.fn()`

### References

- [Source: `_bmad-output/planning-artifacts/epics.md` — Story 4.5 lines 1004–1037]
- [Source: `_bmad-output/planning-artifacts/architecture.md` — Decision 2: Real-time Communication lines 284–295, NestJS Gateway pattern lines ~452–460, Implementation Sequence line 483]
- [Source: `_bmad-output/planning-artifacts/ux-design-specification.md` — OrderStatusTracker component lines 824–833, RTL configuration, Color System, Journey 1 line 666]
- [Source: `hamama-monorepo/packages/shared-types/src/order.types.ts` — OrderStatus type]
- [Source: `hamama-monorepo/packages/shared-types/src/events.types.ts` — OrderStatusChangedEvent]
- [Source: `hamama-monorepo/backend/api/src/modules/orders/orders.controller.ts`]
- [Source: `hamama-monorepo/backend/api/src/modules/orders/orders.service.ts`]
- [Source: `hamama-monorepo/backend/api/src/modules/orders/orders.module.ts`]
- [Source: `hamama-monorepo/backend/api/src/modules/fcm/fcm.service.ts`]
- [Source: `hamama-monorepo/apps/customer/constants/query-keys.ts`]
- [Source: `hamama-monorepo/apps/customer/hooks/useOrderDetail.ts`]
- [Source: `hamama-monorepo/apps/customer/app/(home)/order/[id].tsx`]
- [Source: `hamama-monorepo/apps/customer/app/_layout.tsx`]

## Dev Agent Record

### Agent Model Used

Claude Sonnet 4.6 (GitHub Copilot — vscode-automation-expert mode)

### Debug Log References

### Completion Notes List

### File List
