import { PrismaService } from '../../prisma/prisma.service.js';
import { AdminHardwareJobsQueryDto } from './dto/admin-hardware-jobs-query.dto.js';
import { AdminHardwareJobEventsQueryDto } from './dto/admin-hardware-job-events-query.dto.js';
export declare class AdminHardwareJobsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findAll(query: AdminHardwareJobsQueryDto): Promise<{
        [x: string]: boolean | {
            order: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Order", "public"> | null;
            targetBin: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> | null;
            perfume: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public"> | null;
            id: string;
            createdAt: Temporal.Instant;
            updatedAt: Temporal.Instant;
            targetBinId: string;
            status: "CANCELLED" | "WAITING" | "PICKING" | "PLACING" | "CLOSING" | "CONVEYING" | "QR_SCANNING" | "WAXING" | "DONE" | "ERROR";
            orderId: string;
            retryCount: number;
            errorCode: string | null;
            errorMessage: string | null;
            startedAt: any;
            completedAt: any;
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
        job: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "HardwareJob", "public">;
        order: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Order", "public"> | null;
        customer: any;
        targetBin: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> | null;
        selectedPerfume: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public"> | null;
        events: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "HardwareJobEvent", "public">[];
    }>;
    findEvents(query: AdminHardwareJobEventsQueryDto): Promise<{
        [x: string]: boolean | import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "HardwareJobEvent", "public">[] | {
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
    retry(id: string): Promise<{
        success: boolean;
        job: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "HardwareJob", "public">;
    }>;
    cancel(id: string): Promise<{
        success: boolean;
        job: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "HardwareJob", "public">;
    }>;
    private ensureExists;
    private sanitizeUser;
    private toTimestamp;
    private paginate;
}
