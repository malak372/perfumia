import { NotificationsService } from './notifications.service.js';
export declare class NotificationsController {
    private readonly service;
    constructor(service: NotificationsService);
    list(userId: string): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Notification", "public">[]>;
    markAllRead(userId: string): Promise<{
        updated: number;
    }>;
    markRead(userId: string, id: string): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Notification", "public"> | null>;
}
