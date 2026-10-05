import { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { db } from '../../prisma/db.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RealtimeGateway } from '../../realtime/realtime.gateway.js';
import { NotificationsService } from '../notifications/notifications.service.js';
type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export declare class InventoryReservationService implements OnApplicationBootstrap, OnModuleDestroy {
    private readonly prisma;
    private readonly config;
    private readonly notifications;
    private readonly realtime;
    private readonly logger;
    private cleanupTimer?;
    private cleanupRunning;
    constructor(prisma: PrismaService, config: ConfigService, notifications: NotificationsService, realtime: RealtimeGateway);
    onApplicationBootstrap(): void;
    onModuleDestroy(): void;
    reserveInTransaction(tx: DbTransaction, perfumeId: string, orderId: string, orderNumber: string): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public">>;
    releaseInTransaction(tx: DbTransaction, order: {
        id: string;
        orderNumber: string;
        selectedPerfumeId: string;
    }, reason: string): Promise<boolean>;
    cleanupExpiredReservations(): Promise<void>;
    cancelOpenPaymentsForOrder(orderId: string): Promise<boolean>;
}
export {};
