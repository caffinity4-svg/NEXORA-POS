import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";
import { Logger } from "@nestjs/common";

@WebSocketGateway({
  cors: {
    origin: (process.env.CORS_ORIGINS ?? "http://localhost:3000").split(","),
    credentials: true,
  },
  namespace: "/kitchen",
})
export class KitchenGateway {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(KitchenGateway.name);

  @SubscribeMessage("join_station")
  handleJoinStation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { tenantId: string; station: "kds" | "bds" | "orders" }
  ) {
    const room = `tenant:${payload.tenantId}:${payload.station}`;
    void client.join(room);
    this.logger.log(`Client ${client.id} joined ${room}`);
    return { joined: room };
  }

  broadcastNewOrder(tenantId: string, orderData: unknown) {
    this.server?.to(`tenant:${tenantId}:kds`).emit("kitchen:new_order", orderData);
    this.server?.to(`tenant:${tenantId}:bds`).emit("kitchen:new_order", orderData);
  }

  broadcastItemBumped(tenantId: string, itemData: unknown) {
    this.server?.to(`tenant:${tenantId}:kds`).emit("kitchen:item_bumped", itemData);
    this.server?.to(`tenant:${tenantId}:bds`).emit("kitchen:item_bumped", itemData);
    this.server?.to(`tenant:${tenantId}:orders`).emit("kitchen:item_bumped", itemData);
  }
}
