import { PrismaService } from '../../prisma/prisma.service.js';
import { AdminBinsQueryDto } from './dto/admin-bins-query.dto.js';
import { CreateAdminBinDto } from './dto/create-admin-bin.dto.js';
import { UpdateAdminBinDto } from './dto/update-admin-bin.dto.js';
export declare class AdminBinsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    create(dto: CreateAdminBinDto): Promise<{
        success: boolean;
        bin: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public">;
    }>;
    findAll(query: AdminBinsQueryDto): Promise<{
        success: boolean;
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
        };
        bins: (import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> & {
            inventoryState: {
                availableQuantity: number;
                remainingCapacity: number | null;
                empty: boolean;
                full: boolean;
            };
        })[];
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        bin: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> & {
            inventoryState: {
                availableQuantity: number;
                remainingCapacity: number | null;
                empty: boolean;
                full: boolean;
            };
        };
        perfume: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public"> | null;
        inventoryMovements: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "InventoryMovement", "public">[];
    }>;
    update(id: string, dto: UpdateAdminBinDto): Promise<{
        success: boolean;
        bin: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> & {
            inventoryState: {
                availableQuantity: number;
                remainingCapacity: number | null;
                empty: boolean;
                full: boolean;
            };
        };
    }>;
    assignPerfume(id: string, perfumeId: string): Promise<{
        success: boolean;
        bin: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> & {
            inventoryState: {
                availableQuantity: number;
                remainingCapacity: number | null;
                empty: boolean;
                full: boolean;
            };
        };
    }>;
    unassignPerfume(id: string): Promise<{
        success: boolean;
        bin: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> & {
            inventoryState: {
                availableQuantity: number;
                remainingCapacity: number | null;
                empty: boolean;
                full: boolean;
            };
        };
    }>;
    findByMarker(markerValue: string): Promise<{
        success: boolean;
        verified: boolean;
        bin: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> & {
            inventoryState: {
                availableQuantity: number;
                remainingCapacity: number | null;
                empty: boolean;
                full: boolean;
            };
        };
        perfume: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public"> | null;
    }>;
    private ensureBinExists;
    private ensurePerfumeExists;
    private ensureCodeAvailable;
    private ensureMarkerAvailable;
    private ensurePositionAvailable;
    private withInventoryState;
    private normalizeRequiredString;
    private normalizeOptionalString;
}
