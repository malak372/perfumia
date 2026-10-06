import { PrismaService } from '../../prisma/prisma.service.js';
import { AdminPaymentsQueryDto } from './dto/admin-payments-query.dto.js';
import { AdminPaymentEventsQueryDto } from './dto/admin-payment-events-query.dto.js';
export declare class AdminPaymentsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findAll(query: AdminPaymentsQueryDto): Promise<{
        [x: string]: boolean | {
            customerType: string;
            user: any;
            order: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Order", "public"> | null;
            id: string;
            provider: "STRIPE";
            createdAt: Temporal.Instant;
            updatedAt: Temporal.Instant;
            userId: string | null;
            status: "PAID" | "PROCESSING" | "FAILED" | "CANCELLED" | "PENDING" | "REFUNDED" | "PARTIALLY_REFUNDED";
            orderId: string;
            currency: string;
            amount: import("@prisma/orm-target-postgres/target/codec-types").Numeric<10, 2>;
            stripePaymentIntentId: string | null;
            stripeCheckoutSessionId: string | null;
            failureCode: string | null;
            failureMessage: string | null;
            paidAt: any;
            refundedAt: any;
        }[] | {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
        };
        success: boolean;
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
        };
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        payment: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Payment", "public">;
        customer: {
            type: string;
            user: any;
            contactEmail: string | null;
            contactPhone: string | null;
        };
        order: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Order", "public"> | null;
        events: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "PaymentEvent", "public">[];
        supportTickets: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "SupportTicket", "public">[];
    }>;
    findEvents(query: AdminPaymentEventsQueryDto): Promise<{
        [x: string]: boolean | import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "PaymentEvent", "public">[] | {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
        };
        success: boolean;
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
        };
    }>;
    private ensureExists;
    private sanitizeUser;
    private toTimestamp;
    private paginate;
}
