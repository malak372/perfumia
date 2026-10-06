import { AdminBinsService } from './admin-bins.service.js';
import { AdminBinsQueryDto } from './dto/admin-bins-query.dto.js';
import { AssignBinPerfumeDto } from './dto/assign-bin-perfume.dto.js';
import { CreateAdminBinDto } from './dto/create-admin-bin.dto.js';
import { UpdateAdminBinDto } from './dto/update-admin-bin.dto.js';
export declare class AdminBinsController {
    private readonly service;
    constructor(service: AdminBinsService);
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
    assignPerfume(id: string, dto: AssignBinPerfumeDto): Promise<{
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
}
