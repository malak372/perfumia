import { CreateOrderDto } from './dto/create-order.dto.js';
import { OrdersService } from './orders.service.js';
export declare class OrdersController {
    private readonly service;
    constructor(service: OrdersService);
    create(req: any, guestToken: string | undefined, dto: CreateOrderDto): Promise<{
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
    get(userId: string, id: string): Promise<{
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
    cancel(userId: string, id: string): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Order", "public">>;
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
}
