import { EmailService } from '../../email/email.service.js';
import { FirebasePushService } from '../../firebase/firebase-push.service.js';
import { db } from '../../prisma/db.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RealtimeGateway } from '../../realtime/realtime.gateway.js';
type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type NotificationType = 'ORDER' | 'PAYMENT' | 'SUPPORT' | 'SYSTEM' | 'PROMOTION';
type CreateNotificationInput = {
    userId: string;
    orderId?: string | null;
    type: NotificationType;
    title: string;
    message: string;
    dedupeKey?: string | null;
};
export declare class NotificationsService {
    private readonly prisma;
    private readonly realtime;
    private readonly firebasePush;
    private readonly email;
    constructor(prisma: PrismaService, realtime: RealtimeGateway, firebasePush: FirebasePushService, email: EmailService);
    list(userId: string): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Notification", "public">[]>;
    markRead(userId: string, id: string): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Notification", "public"> | null>;
    markAllRead(userId: string): Promise<{
        updated: number;
    }>;
    create(input: CreateNotificationInput): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Notification", "public"> | null>;
    createInTransaction(tx: DbTransaction, input: CreateNotificationInput): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Notification", "public"> | null>;
    emit(notification: {
        id: string;
        userId: string;
        orderId?: string | null;
        type: string;
        title: string;
        message: string;
        read: boolean;
        readAt?: unknown;
        createdAt: unknown;
    } | null | undefined): void;
    private createWithStore;
    private isCategoryEnabled;
}
export {};
