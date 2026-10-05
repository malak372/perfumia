import { PrismaService } from '../../prisma/prisma.service.js';
import { GuestAccessService } from '../guest/guest-access.service.js';
import { InventoryReservationService } from '../inventory/inventory-reservation.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PersonalizationService } from '../personalization/personalization.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
export declare class OrdersService {
    private readonly prisma;
    private readonly guestAccess;
    private readonly reservations;
    private readonly personalization;
    private readonly notifications;
    constructor(prisma: PrismaService, guestAccess: GuestAccessService, reservations: InventoryReservationService, personalization: PersonalizationService, notifications: NotificationsService);
    private orderNumber;
    create(user: any | null, dto: CreateOrderDto, guestToken?: string): Promise<{
        unitPrice: number;
        trackingPath: string;
        targetBinCode: string;
        giftMessage: {
            type: "NONE" | "TEXT" | "VOICE";
            messageText: string | null;
            voiceReady: boolean;
            qrAssociated: boolean;
            qrUrl: string | null;
            qrAssociatedAt: any;
        };
        id: string;
        createdAt: Temporal.Instant;
        updatedAt: Temporal.Instant;
        userId: string | null;
        status: "CANCELLED" | "CREATED" | "PENDING_PAYMENT" | "PAID" | "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
        preferenceId: string;
        contactEmail: string | null;
        selectedPerfumeId: string;
        contactPhone: string | null;
        orderNumber: string;
        source: "WEB" | "MOBILE" | "KIOSK";
        trackingToken: string;
    }>;
    list(userId: string): Promise<{
        payments?: any;
        invoice?: any;
        id: any;
        orderNumber: any;
        source: any;
        status: any;
        unitPrice: number;
        createdAt: any;
        updatedAt: any;
        perfume: any;
        recipientName: any;
        hardware: {
            status: any;
            errorCode: any;
            errorMessage: any;
        } | null;
        giftMessage: {
            type: any;
            messageText: any;
            voiceReady: boolean;
            qrAssociated: boolean;
            qrUrl: any;
            qrAssociatedAt: any;
        } | null;
    }[]>;
    get(userId: string, orderId: string): Promise<{
        payments?: any;
        invoice?: any;
        id: any;
        orderNumber: any;
        source: any;
        status: any;
        unitPrice: number;
        createdAt: any;
        updatedAt: any;
        perfume: any;
        recipientName: any;
        hardware: {
            status: any;
            errorCode: any;
            errorMessage: any;
        } | null;
        giftMessage: {
            type: any;
            messageText: any;
            voiceReady: boolean;
            qrAssociated: boolean;
            qrUrl: any;
            qrAssociatedAt: any;
        } | null;
    }>;
    track(token: string): Promise<{
        payments?: any;
        invoice?: any;
        id: any;
        orderNumber: any;
        source: any;
        status: any;
        unitPrice: number;
        createdAt: any;
        updatedAt: any;
        perfume: any;
        recipientName: any;
        hardware: {
            status: any;
            errorCode: any;
            errorMessage: any;
        } | null;
        giftMessage: {
            type: any;
            messageText: any;
            voiceReady: boolean;
            qrAssociated: boolean;
            qrUrl: any;
            qrAssociatedAt: any;
        } | null;
    }>;
    cancel(userId: string, orderId: string): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Order", "public">>;
    private formatDetails;
}
