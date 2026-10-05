import 'dotenv/config';
import { OnGatewayConnection } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
export declare class RealtimeGateway implements OnGatewayConnection {
    private readonly supabase;
    private readonly prisma;
    server: Server;
    constructor(supabase: SupabaseService, prisma: PrismaService);
    handleConnection(client: Socket): Promise<void>;
    emitToUser(userId: string, event: string, payload: unknown): void;
    emitToAdmins(event: string, payload: unknown): void;
    emitOrderStatus(orderId: string, userId: string | null | undefined, payload: unknown): void;
    emitHardwareStatus(payload: unknown): void;
}
