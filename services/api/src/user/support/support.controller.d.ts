import { CreateTicketDto } from './dto/create-ticket.dto.js';
import { SupportService } from './support.service.js';
export declare class SupportController {
    private readonly service;
    constructor(service: SupportService);
    create(user: any, dto: CreateTicketDto): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "SupportTicket", "public">>;
    list(userId: string): import("@prisma/orm-framework/components/runtime").AsyncIterableResult<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "SupportTicket", "public">>;
    get(userId: string, id: string): Promise<{
        attachments: {
            id: any;
            type: any;
            fileName: any;
            mimeType: any;
            sizeBytes: any;
            createdAt: any;
            url: string;
        }[];
        id: string;
        createdAt: any;
        updatedAt: any;
        userId: string | null;
        adminReply: string | null;
        message: string;
        status: "CLOSED" | "OPEN" | "IN_PROGRESS" | "RESOLVED";
        subject: string;
        orderId: string | null;
        paymentId: string | null;
        category: "OTHER" | "ORDER" | "PAYMENT" | "ACCOUNT" | "HARDWARE" | "DELIVERY";
        requesterEmail: string | null;
        requesterName: string | null;
        resolvedAt: any;
        ticketNumber: string;
    }>;
    addAttachment(userId: string, ticketId: string, file: any): Promise<{
        id: any;
        type: any;
        fileName: any;
        mimeType: any;
        sizeBytes: any;
        createdAt: any;
        url: string;
    }>;
}
