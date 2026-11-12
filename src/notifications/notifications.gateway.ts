import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@WebSocketGateway({
  cors: {
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, Postman, same-origin)
      if (!origin) return callback(null, true);

      const allowedOrigins = process.env.CORS_ORIGINS
        ? process.env.CORS_ORIGINS.split(',').map(o => o.trim())
        : ['http://localhost:3000'];

      if (allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  },
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private logger = new Logger('NotificationsGateway');
  private userSocketMap = new Map<number, Set<string>>();

  constructor(private jwtService: JwtService) {}

  async handleConnection(client: Socket) {
    try {
      const userId = await this.validateClient(client);
      if (userId) {
        (client as any).userId = userId;
        if (!this.userSocketMap.has(userId)) {
          this.userSocketMap.set(userId, new Set());
        }
        this.userSocketMap.get(userId).add(client.id);
        client.join(`user_${userId}`);
        this.logger.log(`Client connected: ${client.id} (user: ${userId})`);
      } else {
        client.disconnect();
      }
    } catch (error) {
      this.logger.warn(`Connection rejected for ${client.id}: ${error.message}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const userId = (client as any).userId as number;
    if (userId) {
      const sockets = this.userSocketMap.get(userId);
      if (sockets) {
        sockets.delete(client.id);
        if (sockets.size === 0) {
          this.userSocketMap.delete(userId);
        }
      }
      client.leave(`user_${userId}`);
      this.logger.log(`Client disconnected: ${client.id} (user: ${userId})`);
    }
  }

  @SubscribeMessage('authenticate')
  handleAuthenticate(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { token?: string; userId?: number },
  ) {
    // Validate token if provided, otherwise check if already authenticated via handshake
    if (data?.token) {
      try {
        const payload = this.jwtService.verify(data.token, {
          secret: process.env.JWT_SECRET,
        });
        const userId = payload.user_id || payload.sub;
        if (userId) {
          // Remove from old room if re-authenticating
          const oldUserId = (client as any).userId;
          if (oldUserId && oldUserId !== userId) {
            const sockets = this.userSocketMap.get(oldUserId);
            if (sockets) {
              sockets.delete(client.id);
              if (sockets.size === 0) {
                this.userSocketMap.delete(oldUserId);
              }
            }
            client.leave(`user_${oldUserId}`);
          }

          (client as any).userId = userId;
          if (!this.userSocketMap.has(userId)) {
            this.userSocketMap.set(userId, new Set());
          }
          this.userSocketMap.get(userId).add(client.id);
          client.join(`user_${userId}`);
          this.logger.log(`Client authenticated: ${client.id} (user: ${userId})`);
          return { event: 'authenticated', data: { success: true } };
        }
      } catch (error) {
        this.logger.warn(`Auth failed for ${client.id}: ${error.message}`);
        return { event: 'authenticated', data: { success: false, error: 'Invalid token' } };
      }
    }

    // Check if already authenticated via handshake
    const existingUserId = (client as any).userId;
    if (existingUserId) {
      return { event: 'authenticated', data: { success: true } };
    }

    return { event: 'authenticated', data: { success: false, error: 'No valid authentication' } };
  }

  @SubscribeMessage('joinRequest')
  handleJoinRequest(
    @ConnectedSocket() client: Socket,
    @MessageBody() requestId: string,
  ) {
    if (!requestId) {
      return { event: 'joinedRequest', data: { success: false, error: 'Missing requestId' } };
    }
    client.join(`request_${requestId}`);
    this.logger.log(`Client ${client.id} joined request_${requestId}`);
    return { event: 'joinedRequest', data: { success: true, requestId } };
  }

  @SubscribeMessage('leaveRequest')
  handleLeaveRequest(
    @ConnectedSocket() client: Socket,
    @MessageBody() requestId: string,
  ) {
    if (!requestId) {
      return { event: 'leftRequest', data: { success: false, error: 'Missing requestId' } };
    }
    client.leave(`request_${requestId}`);
    this.logger.log(`Client ${client.id} left request_${requestId}`);
    return { event: 'leftRequest', data: { success: true, requestId } };
  }

  sendToUser(userId: number, notification: any) {
    this.server.to(`user_${userId}`).emit('notification', notification);
    this.logger.log(`Notification sent to user ${userId}: ${notification.title}`);
  }

  sendToRequestRoom(requestId: string, event: string, data: any) {
    this.server.to(`request_${requestId}`).emit(event, data);
    this.logger.log(`Event ${event} sent to request_${requestId}`);
  }

  /**
   * Validate JWT from handshake query params, auth header, or cookie
   */
  private async validateClient(client: Socket): Promise<number | null> {
    // Try query param first
    const token = client.handshake.query.token as string;
    if (token) {
      try {
        const payload = this.jwtService.verify(token, {
          secret: process.env.JWT_SECRET,
        });
        return payload.user_id || payload.sub || null;
      } catch (error) {
        this.logger.warn(`Handshake token validation failed: ${error.message}`);
        return null;
      }
    }

    // Try Authorization header
    const authHeader = client.handshake.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const bearerToken = authHeader.substring(7);
      try {
        const payload = this.jwtService.verify(bearerToken, {
          secret: process.env.JWT_SECRET,
        });
        return payload.user_id || payload.sub || null;
      } catch (error) {
        this.logger.warn(`Handshake auth header validation failed: ${error.message}`);
        return null;
      }
    }

    // Try cookie (httpOnly access_token)
    const cookieHeader = client.handshake.headers.cookie;
    if (cookieHeader) {
      const cookies = this.parseCookies(cookieHeader);
      const cookieToken = cookies.access_token;
      if (cookieToken) {
        try {
          const payload = this.jwtService.verify(cookieToken, {
            secret: process.env.JWT_SECRET,
          });
          return payload.user_id || payload.sub || null;
        } catch (error) {
          this.logger.warn(`Handshake cookie token validation failed: ${error.message}`);
          return null;
        }
      }
    }

    return null;
  }

  /**
   * Parse cookie header string into object
   */
  private parseCookies(cookieHeader: string): Record<string, string> {
    const cookies: Record<string, string> = {};
    cookieHeader.split(';').forEach((cookie) => {
      const [name, ...rest] = cookie.split('=');
      const trimmedName = name?.trim();
      if (trimmedName) {
        cookies[trimmedName] = rest.join('=').trim();
      }
    });
    return cookies;
  }
}
