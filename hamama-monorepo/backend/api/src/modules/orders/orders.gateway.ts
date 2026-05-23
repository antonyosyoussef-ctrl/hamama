/**
 * OrdersGateway — Story 4.5 AC4, AC5 | Story 5.3 AC1, AC2
 *
 * WebSocket gateway for real-time order status events.
 *
 * CURRENT STATE: Stub implementation — logs only.
 * Socket.IO packages (@nestjs/websockets, @nestjs/platform-socket.io, socket.io)
 * are not installed in this project yet. Add them to package.json to enable.
 *
 * When packages are installed:
 * 1. Add to backend/api/package.json:
 *    "@nestjs/websockets": "^11.0.0", "@nestjs/platform-socket.io": "^11.0.0", "socket.io": "^4.0.0"
 * 2. Add to app.module imports: IoAdapter from @nestjs/platform-socket.io
 * 3. Uncomment the decorators and Server/Socket imports below
 * 4. Add `app.useWebSocketAdapter(new IoAdapter(app))` to main.ts
 *
 * Frontend fallback: REST polling every 30s via useOrderTracking hook (always active).
 * Merchant alert fallback: FCM push notification with data payload (Story 5.3 AC1).
 */
import { Injectable, Logger } from '@nestjs/common'
import type { OrderStatus, OrderStatusChangedEvent, MerchantNewOrderEvent, DriverAssignmentEvent, PickupStopUpdatedEvent, OrderPaymentFailedEvent } from '@hamama/shared-types'

// TODO Story 4.5 future: enable when WebSocket packages installed
// import {
//   WebSocketGateway, WebSocketServer, SubscribeMessage,
//   MessageBody, ConnectedSocket, OnGatewayInit
// } from '@nestjs/websockets'
// import { Server, Socket } from 'socket.io'
// import { v4 as uuidv4 } from 'uuid'

// @WebSocketGateway({ namespace: 'orders', cors: { origin: '*' } })
@Injectable()
export class OrdersGateway {
  private readonly logger = new Logger(OrdersGateway.name)

  // @WebSocketServer()
  // private server!: Server

  // afterInit(): void {
  //   this.logger.log('OrdersGateway initialized — namespace: /orders')
  // }

  /**
   * Stub: when WebSocket is enabled, client would call socket.join(`order:${orderId}`)
   * For now: polling fallback in useOrderTracking handles updates (30s interval).
   */
  // @SubscribeMessage('join:order')
  // handleJoinOrder(
  //   @MessageBody() data: { orderId: string },
  //   @ConnectedSocket() client: Socket,
  // ): void {
  //   const room = `order:${data.orderId}`
  //   void client.join(room)
  //   this.logger.log(`Socket ${client.id} joined room ${room}`)
  //   client.emit('joined:order', { room })
  // }

  /**
   * Broadcast order status change to all clients in the order room.
   * Called from OrdersService whenever status transitions.
   *
   * CURRENT STATE: logs only. REST polling fallback ensures customers see updates within 30s.
   *
   * Story 4.5 AC5: when WebSocket is enabled, broadcasts `order:status_changed` event
   * to room `order:{orderId}` — customers receive update < 5 seconds.
   */
  emitStatusChanged(
    orderId: string,
    fromStatus: OrderStatus,
    toStatus: OrderStatus,
    neighborhoodId: string,
  ): void {
    // Stub: log only — polling fallback is active on the frontend
    this.logger.log(
      `[STUB] order:status_changed ${orderId}: ${fromStatus} → ${toStatus} (neighborhood: ${neighborhoodId})`,
    )

    // TODO Story 4.5 future: uncomment when WebSocket packages installed
    // const event: OrderStatusChangedEvent = {
    //   eventId: uuidv4(),
    //   timestamp: new Date().toISOString(),
    //   neighborhoodId,
    //   orderId,
    //   fromStatus,
    //   toStatus,
    //   changedBy: 'system',
    // }
    // this.server.to(`order:${orderId}`).emit('order:status_changed', event)
    // this.logger.log(`Emitted order:status_changed for ${orderId}: ${fromStatus} → ${toStatus}`)
  }

  /**
   * Emit merchant:new_order event to the merchant's room.
   * Story 5.3 AC1 — real-time alert when a new pending order arrives.
   *
   * CURRENT STATE: logs only. FCM push notification is the live delivery path
   * (see OrdersService.notifyMerchantNewOrder).
   *
   * TODO Story 5.3 future: uncomment when WebSocket packages installed.
   * Merchant app joins room `merchant:{merchantId}` after authentication.
   */
  emitMerchantNewOrder(event: MerchantNewOrderEvent): void {
    this.logger.log(
      `[STUB] merchant:new_order orderId=${event.orderId} merchantId=${event.merchantId} itemCount=${event.itemCount}`,
    )

    // TODO Story 5.3 future: uncomment when WebSocket packages installed
    // this.server.to(`merchant:${event.merchantId}`).emit('merchant:new_order', event)
    // this.logger.log(`Emitted merchant:new_order for order ${event.orderId} to merchant ${event.merchantId}`)
  }

  /**
   * Emit driver:new_assignment event to the driver's room.
   * Story 6.1 AC1, AC2 — full-screen assignment card with merchant names,
   * neighborhood, estimated earnings, and قبول/تجاهل buttons.
   *
   * CURRENT STATE: logs only. FCM push notification can serve as fallback delivery.
   *
   * TODO Story 6.1 future: uncomment when WebSocket packages installed.
   * Driver app joins room `driver:{driverId}` after authentication.
   */
  emitDriverNewAssignment(event: DriverAssignmentEvent): void {
    this.logger.log(
      `[STUB] driver:new_assignment orderId=${event.orderId} driverId=${event.driverId} merchants=${event.merchantNames.join(', ')}`,
    )

    // TODO Story 6.1 future: uncomment when WebSocket packages installed
    // this.server.to(`driver:${event.driverId}`).emit('driver:new_assignment', event)
    // this.logger.log(`Emitted driver:new_assignment for order ${event.orderId} to driver ${event.driverId}`)
  }

  /**
   * Emit driver:pickup_stop_updated event to customer and merchant rooms.
   * Story 6.2 AC4, AC5 — live update of stop completion state.
   *
   * CURRENT STATE: logs only. FCM push handles customer notification.
   *
   * TODO Story 6.2 future: uncomment when WebSocket packages installed.
   */
  emitPickupStopUpdated(event: PickupStopUpdatedEvent): void {
    this.logger.log(
      `[STUB] driver:pickup_stop_updated orderId=${event.orderId} merchantId=${event.merchantId} remaining=${event.remainingStops} fullyPickedUp=${event.orderFullyPickedUp}`,
    )

    // TODO Story 6.2 future: uncomment when WebSocket packages installed
    // this.server.to(`order:${event.orderId}`).emit('driver:pickup_stop_updated', event)
    // if (event.orderFullyPickedUp) {
    //   this.server.to(`merchant:${event.merchantId}`).emit('driver:pickup_stop_updated', event)
    // }
  }

  /**
   * Emit group-cart:updated event to all participants in the group cart room.
   * Story 11.3 AC4 — real-time item sync across participants.
   *
   * CURRENT STATE: logs only. React Query polling fallback active (10s refetch).
   *
   * TODO Story 11.3 future: uncomment when WebSocket packages installed.
   * Clients join room `group:{token}` after opening the group cart screen.
   */
  emitGroupCartUpdated(token: string, cart: unknown): void {
    this.logger.log(`[STUB] group-cart:updated token=${token}`)

    // TODO Story 11.3 future: uncomment when WebSocket packages installed
    // this.server.to(`group:${token}`).emit('group-cart:updated', cart)
  }

  /**
   * Story 15-1: Emit order:payment_failed event to the customer's order room.
   *
   * CURRENT STATE: logs only — Socket.IO packages not yet installed.
   * Customer app listens for this event to show the payment failure banner.
   * Polling fallback (30s) also catches the status change via REST.
   */
  emitPaymentFailed(orderId: string, customerId: string): void {
    this.logger.warn(`[STUB] order:payment_failed orderId=${orderId} customerId=${customerId}`)

    // TODO Story 15-1 future: uncomment when WebSocket packages installed
    // const event: OrderPaymentFailedEvent = {
    //   orderId,
    //   customerId,
    //   timestamp: new Date().toISOString(),
    // }
    // this.server.to(`order:${orderId}`).emit('order:payment_failed', event)
  }
}
