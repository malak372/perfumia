import { AdminPerfumesService } from './admin-perfumes.service.js';
import { AdminPerfumesQueryDto } from './dto/admin-perfumes-query.dto.js';
import { CreateAdminPerfumeDto } from './dto/create-admin-perfume.dto.js';
import { UpdateAdminPerfumeDto } from './dto/update-admin-perfume.dto.js';
export declare class AdminPerfumesController {
    private readonly service;
    constructor(service: AdminPerfumesService);
    create(dto: CreateAdminPerfumeDto): Promise<{
        success: boolean;
        perfume: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public">;
    }>;
    findAll(query: AdminPerfumesQueryDto): Promise<{
        success: boolean;
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
        };
        perfumes: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public">[];
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        perfume: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public">;
        inventory: {
            bins: number;
            quantity: number;
            reservedQuantity: number;
            availableQuantity: number;
        };
        bins: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public">[];
        inventoryMovements: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "InventoryMovement", "public">[];
    }>;
    update(id: string, dto: UpdateAdminPerfumeDto): Promise<{
        success: boolean;
        perfume: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public">;
    }>;
    activate(id: string): Promise<{
        success: boolean;
        perfume: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public">;
    }>;
    deactivate(id: string): Promise<{
        success: boolean;
        perfume: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public">;
    }>;
}
