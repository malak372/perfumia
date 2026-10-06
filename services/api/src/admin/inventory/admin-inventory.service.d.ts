import { PrismaService } from '../../prisma/prisma.service.js';
import { AdjustInventoryDto } from './dto/adjust-inventory.dto.js';
import { AdminInventoryQueryDto } from './dto/admin-inventory-query.dto.js';
import { InventoryMovementsQueryDto } from './dto/inventory-movements-query.dto.js';
import { PickInventoryDto } from './dto/pick-inventory.dto.js';
import { ReleaseInventoryDto } from './dto/release-inventory.dto.js';
import { ReserveInventoryDto } from './dto/reserve-inventory.dto.js';
import { RestockInventoryDto } from './dto/restock-inventory.dto.js';
export declare class AdminInventoryService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findAll(query: AdminInventoryQueryDto): Promise<{
        [x: string]: boolean | {
            perfume: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public"> | null;
            availableQuantity: number;
            remainingCapacity: number | null;
            id: string;
            createdAt: Temporal.Instant;
            updatedAt: Temporal.Instant;
            code: string;
            row: number;
            column: number;
            capacity: number | null;
            quantity: number;
            reservedQuantity: number;
            perfumeId: string | null;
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
    findMovements(query: InventoryMovementsQueryDto): Promise<{
        [x: string]: boolean | import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "InventoryMovement", "public">[] | {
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
    findBin(binId: string): Promise<{
        success: boolean;
        inventory: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> & {
            availableQuantity: number;
            remainingCapacity: number | null;
        };
        perfume: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Perfume", "public"> | null;
        movements: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "InventoryMovement", "public">[];
    }>;
    restock(binId: string, dto: RestockInventoryDto): Promise<{
        success: boolean;
        inventory: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> & {
            availableQuantity: number;
            remainingCapacity: number | null;
        };
    }>;
    reserve(binId: string, dto: ReserveInventoryDto): Promise<{
        success: boolean;
        inventory: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> & {
            availableQuantity: number;
            remainingCapacity: number | null;
        };
    }>;
    release(binId: string, dto: ReleaseInventoryDto): Promise<{
        success: boolean;
        inventory: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> & {
            availableQuantity: number;
            remainingCapacity: number | null;
        };
    }>;
    pick(binId: string, dto: PickInventoryDto): Promise<{
        success: boolean;
        inventory: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> & {
            availableQuantity: number;
            remainingCapacity: number | null;
        };
    }>;
    adjust(binId: string, dto: AdjustInventoryDto): Promise<{
        success: boolean;
        adjustment: {
            previousQuantity: number;
            newQuantity: number;
            difference: number;
        };
        inventory: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Bin", "public"> & {
            availableQuantity: number;
            remainingCapacity: number | null;
        };
    }>;
    private createMovement;
    private ensureBinExists;
    private ensureAssignedBin;
    private buildInventoryState;
    private paginate;
    private normalizeOptionalString;
}
