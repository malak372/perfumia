var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import 'dotenv/config';
import { WebSocketGateway, WebSocketServer, } from '@nestjs/websockets';
import { PrismaService } from '../prisma/prisma.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
const allowedOrigins = (process.env['CORS_ORIGINS'] ??
    'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
let RealtimeGateway = class RealtimeGateway {
    supabase;
    prisma;
    server;
    constructor(supabase, prisma) {
        this.supabase = supabase;
        this.prisma = prisma;
    }
    async handleConnection(client) {
        try {
            const authToken = client.handshake
                .auth?.token;
            const authorizationHeader = client.handshake
                .headers
                .authorization;
            let token;
            if (typeof authToken ===
                'string' &&
                authToken.length > 0) {
                token =
                    authToken;
            }
            if (!token &&
                typeof authorizationHeader ===
                    'string') {
                const [type, bearerToken,] = authorizationHeader
                    .split(' ');
                if (type ===
                    'Bearer' &&
                    bearerToken) {
                    token =
                        bearerToken;
                }
            }
            if (token) {
                const authUser = await this.supabase
                    .verifyAccessToken(token);
                if (!authUser
                    .email_confirmed_at) {
                    client.disconnect();
                    return;
                }
                const profile = await this.prisma.db.orm.public.User.first({
                    id: authUser.id,
                });
                if (!profile ||
                    profile.deletedAt) {
                    client.disconnect();
                    return;
                }
                client.data.user =
                    profile;
                await client.join(`user:${profile.id}`);
                if (profile.role ===
                    'ADMIN') {
                    await client.join('admins');
                }
                return;
            }
            const trackingToken = client.handshake
                .auth
                ?.trackingToken;
            if (typeof trackingToken !==
                'string' ||
                trackingToken.length === 0) {
                client.disconnect();
                return;
            }
            const order = await this.prisma.db.orm.public.Order.first({
                trackingToken,
            });
            if (!order ||
                order.userId) {
                client.disconnect();
                return;
            }
            client.data
                .guestOrderId =
                order.id;
            await client.join(`order:${order.id}`);
        }
        catch {
            client.disconnect();
        }
    }
    emitToUser(userId, event, payload) {
        this.server
            .to(`user:${userId}`)
            .emit(event, payload);
    }
    emitToAdmins(event, payload) {
        this.server
            .to('admins')
            .emit(event, payload);
    }
    emitOrderStatus(orderId, userId, payload) {
        this.server
            .to(`order:${orderId}`)
            .emit('order.status', payload);
        if (userId) {
            this.emitToUser(userId, 'order.status', payload);
        }
    }
    emitHardwareStatus(payload) {
        this.emitToAdmins('hardware.status', payload);
    }
};
__decorate([
    WebSocketServer(),
    __metadata("design:type", Function)
], RealtimeGateway.prototype, "server", void 0);
RealtimeGateway = __decorate([
    WebSocketGateway({
        namespace: '/realtime',
        cors: {
            origin: allowedOrigins,
            credentials: true,
        },
    }),
    __metadata("design:paramtypes", [SupabaseService,
        PrismaService])
], RealtimeGateway);
export { RealtimeGateway };
//# sourceMappingURL=realtime.gateway.js.map