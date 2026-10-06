import { PrismaService } from '../../prisma/prisma.service.js';
import { AdminOrdersQueryDto } from './dto/admin-orders-query.dto.js';
import { UpdateAdminOrderStatusDto } from './dto/update-admin-order-status.dto.js';
type OrderStatus = 'CREATED' | 'PENDING_PAYMENT' | 'PAID' | 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
export declare class AdminOrdersService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findAll(query: AdminOrdersQueryDto): Promise<{
        success: boolean;
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
        };
        orders: {
            user: any;
            selectedPerfume: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public"> | null;
            customerType: string;
            id: string;
            createdAt: Temporal.Instant;
            updatedAt: Temporal.Instant;
            userId: string | null;
            status: "CREATED" | "PENDING_PAYMENT" | "PAID" | "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED" | "CANCELLED";
            preferenceId: string;
            contactEmail: string | null;
            orderNumber: string;
            source: "WEB" | "MOBILE" | "KIOSK";
            contactPhone: string | null;
            trackingToken: string;
            selectedPerfumeId: string;
            unitPrice: import("@prisma/orm-target-postgres/target/codec-types").Numeric<10, 2>;
        }[];
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        order: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Order", "public">;
        customer: {
            type: string;
            user: any;
            contactEmail: string | null;
            contactPhone: string | null;
        };
        preference: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "GiftPreference", "public"> | null;
        selectedPerfume: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public"> | null;
        giftMessage: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "GiftMessage", "public"> | null;
        recommendations: any[];
        payments: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Payment", "public">[];
        hardwareJob: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "HardwareJob", "public"> | null;
        inventoryMovements: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "InventoryMovement", "public">[];
        notifications: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Notification", "public">[];
        supportTickets: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "SupportTicket", "public">[];
    }>;
    updateStatus(id: string, dto: UpdateAdminOrderStatusDto): Promise<{
        success: boolean;
        previousStatus: OrderStatus;
        order: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Order", "public">;
    }>;
    private validateStatusTransition;
    private validateTransitionRequirements;
    private ensureExists;
    private sanitizeUser;
    private toTimestamp;
    private paginate;
}
export {};
