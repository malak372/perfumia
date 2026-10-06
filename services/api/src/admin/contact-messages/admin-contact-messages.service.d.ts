import { PrismaService } from '../../prisma/prisma.service.js';
import { AdminContactMessagesQueryDto } from './dto/admin-contact-messages-query.dto.js';
import { ReplyContactMessageDto } from './dto/reply-contact-message.dto.js';
import { UpdateContactMessageStatusDto } from './dto/update-contact-message-status.dto.js';
export declare class AdminContactMessagesService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findAll(query: AdminContactMessagesQueryDto): Promise<{
        success: boolean;
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
        };
        messages: {
            customerType: string;
            user: any;
            id: string;
            name: string;
            createdAt: Temporal.Instant;
            updatedAt: Temporal.Instant;
            userId: string | null;
            email: string;
            subject: string;
            message: string;
            status: "CLOSED" | "NEW" | "READ" | "REPLIED";
            adminReply: string | null;
            repliedAt: any;
        }[];
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        message: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "ContactMessage", "public">;
        customer: {
            type: string;
            user: any;
            name: string;
            email: string;
        };
    }>;
    updateStatus(id: string, dto: UpdateContactMessageStatusDto): Promise<{
        success: boolean;
        message: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "ContactMessage", "public">;
    }>;
    reply(id: string, dto: ReplyContactMessageDto): Promise<{
        success: boolean;
        message: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "ContactMessage", "public">;
    }>;
    private ensureExists;
    private sanitizeUser;
    private toTimestamp;
    private paginate;
}
