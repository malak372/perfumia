/**
 * @file admin-inventory.service.ts
 * @description
 * Provides administrative inventory management logic
 * for the PERFUMIA system.
 *
 * Handles stock inspection, restocking, reservation,
 * reservation release, physical picking, adjustments,
 * and inventory movement history.
 *
 * @author Eman
 */

import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import {
    PrismaService,
} from '../../prisma/prisma.service.js';

import {
    AdjustInventoryDto,
} from './dto/adjust-inventory.dto.js';

import {
    AdminInventoryQueryDto,
} from './dto/admin-inventory-query.dto.js';

import {
    InventoryMovementsQueryDto,
} from './dto/inventory-movements-query.dto.js';

import {
    PickInventoryDto,
} from './dto/pick-inventory.dto.js';

import {
    ReleaseInventoryDto,
} from './dto/release-inventory.dto.js';

import {
    ReserveInventoryDto,
} from './dto/reserve-inventory.dto.js';

import {
    RestockInventoryDto,
} from './dto/restock-inventory.dto.js';

@Injectable()
export class AdminInventoryService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }

    /**
     * Retrieves the current inventory state for all bins.
     *
     * Perfume information is attached to each bin and
     * calculated inventory values are included.
     *
     * @param query Inventory filtering and pagination options.
     * @returns Filtered and paginated inventory records.
     */
    async findAll(
        query: AdminInventoryQueryDto,
    ) {
        const [
            bins,
            perfumes,
        ] =
            await Promise.all([
                this.prisma.db.orm.public.Bin.all(),

                this.prisma.db.orm.public.Perfume.all(),
            ]);

        const perfumeMap =
            new Map(
                perfumes.map(
                    (perfume) => [
                        perfume.id,
                        perfume,
                    ],
                ),
            );

        let inventory =
            bins.map(
                (bin) => ({
                    ...bin,

                    perfume:
                        bin.perfumeId
                            ? perfumeMap.get(
                                bin.perfumeId,
                            ) ?? null
                            : null,

                    availableQuantity:
                        Math.max(
                            0,
                            bin.quantity -
                            bin.reservedQuantity,
                        ),

                    remainingCapacity:
                        bin.capacity === null
                            ? null
                            : Math.max(
                                0,
                                bin.capacity -
                                bin.quantity,
                            ),
                }),
            );

        if (
            query.status ===
            'in-stock'
        ) {
            inventory =
                inventory.filter(
                    (item) =>
                        item.availableQuantity >
                        0,
                );
        }

        if (
            query.status ===
            'out-of-stock'
        ) {
            inventory =
                inventory.filter(
                    (item) =>
                        item.availableQuantity ===
                        0,
                );
        }

        if (
            query.status ===
            'reserved'
        ) {
            inventory =
                inventory.filter(
                    (item) =>
                        item.reservedQuantity >
                        0,
                );
        }

        if (
            query.status ===
            'full'
        ) {
            inventory =
                inventory.filter(
                    (item) =>
                        item.capacity !== null &&
                        item.quantity >=
                        item.capacity,
                );
        }

        if (query.search) {
            const search =
                query.search
                    .trim()
                    .toLowerCase();

            if (search) {
                inventory =
                    inventory.filter(
                        (item) =>
                            item.code
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||
                            item.markerValue
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||
                            item.perfume?.name
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||
                            item.perfume?.brand
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||
                            item.perfume?.sku
                                .toLowerCase()
                                .includes(
                                    search,
                                ),
                    );
            }
        }

        inventory.sort(
            (a, b) => {
                if (
                    a.row !==
                    b.row
                ) {
                    return (
                        a.row -
                        b.row
                    );
                }

                return (
                    a.column -
                    b.column
                );
            },
        );

        return this.paginate(
            inventory,
            query.page,
            query.limit,
            'inventory',
        );
    }

    /**
     * Retrieves inventory movement history.
     *
     * Results may be filtered by movement type,
     * bin, or perfume.
     *
     * @param query Movement filtering and pagination options.
     * @returns Filtered and paginated movement records.
     */
    async findMovements(
        query: InventoryMovementsQueryDto,
    ) {
        let movements =
            await this.prisma.db.orm.public.InventoryMovement.all();

        if (query.type) {
            movements =
                movements.filter(
                    (movement) =>
                        movement.type ===
                        query.type,
                );
        }

        if (query.binId) {
            movements =
                movements.filter(
                    (movement) =>
                        movement.binId ===
                        query.binId,
                );
        }

        if (query.perfumeId) {
            movements =
                movements.filter(
                    (movement) =>
                        movement.perfumeId ===
                        query.perfumeId,
                );
        }

        return this.paginate(
            movements,
            query.page,
            query.limit,
            'movements',
        );
    }

    /**
     * Retrieves inventory information for a specific bin.
     *
     * Includes the assigned perfume and movement history.
     *
     * @param binId Unique identifier of the bin.
     * @returns Bin inventory details and movement history.
     */
    async findBin(
        binId: string,
    ) {
        const bin =
            await this.ensureBinExists(
                binId,
            );

        const [
            perfume,
            movements,
        ] =
            await Promise.all([
                bin.perfumeId
                    ? this.prisma.db.orm.public.Perfume.first({
                        id:
                            bin.perfumeId,
                    })
                    : Promise.resolve(
                        null,
                    ),

                this.prisma.db.orm.public.InventoryMovement
                    .where({
                        binId,
                    })
                    .all(),
            ]);

        return {
            success: true,

            inventory:
                this.buildInventoryState(
                    bin,
                ),

            perfume,

            movements,
        };
    }

    /**
     * Adds physical stock to a storage bin.
     *
     * The operation is rejected when the resulting
     * quantity exceeds the configured bin capacity.
     *
     * @param binId Unique identifier of the bin.
     * @param dto Restock information.
     * @returns Updated inventory state.
     */
    async restock(
        binId: string,
        dto: RestockInventoryDto,
    ) {
        const bin =
            await this.ensureAssignedBin(
                binId,
            );

        const nextQuantity =
            bin.quantity +
            dto.quantity;

        if (
            bin.capacity !== null &&
            nextQuantity >
            bin.capacity
        ) {
            throw new ConflictException(
                'Restock quantity exceeds bin capacity',
            );
        }

        const updated =
            await this.prisma.db.orm.public.Bin
                .where({
                    id: binId,
                })
                .update({
                    quantity:
                        nextQuantity,
                });

        if (!updated) {
            throw new NotFoundException(
                'Bin not found',
            );
        }

        await this.createMovement(
            binId,
            bin.perfumeId!,
            'RESTOCK',
            dto.quantity,
            dto.note,
            undefined,
        );

        return {
            success: true,

            inventory:
                this.buildInventoryState(
                    updated,
                ),
        };
    }

    /**
     * Reserves available inventory for an order.
     *
     * Reservation does not remove physical stock.
     * It increases the reserved quantity only.
     *
     * @param binId Unique identifier of the bin.
     * @param dto Reservation information.
     * @returns Updated inventory state.
     */
    async reserve(
        binId: string,
        dto: ReserveInventoryDto,
    ) {
        const bin =
            await this.ensureAssignedBin(
                binId,
            );

        const available =
            bin.quantity -
            bin.reservedQuantity;

        if (
            dto.quantity >
            available
        ) {
            throw new ConflictException(
                'Insufficient available inventory',
            );
        }

        const updated =
            await this.prisma.db.orm.public.Bin
                .where({
                    id: binId,
                })
                .update({
                    reservedQuantity:
                        bin.reservedQuantity +
                        dto.quantity,
                });

        if (!updated) {
            throw new NotFoundException(
                'Bin not found',
            );
        }

        await this.createMovement(
            binId,
            bin.perfumeId!,
            'RESERVE',
            dto.quantity,
            dto.note,
            dto.orderId,
        );

        return {
            success: true,

            inventory:
                this.buildInventoryState(
                    updated,
                ),
        };
    }

    /**
     * Releases previously reserved inventory.
     *
     * The operation decreases the reserved quantity
     * without modifying physical stock.
     *
     * @param binId Unique identifier of the bin.
     * @param dto Reservation release information.
     * @returns Updated inventory state.
     */
    async release(
        binId: string,
        dto: ReleaseInventoryDto,
    ) {
        const bin =
            await this.ensureAssignedBin(
                binId,
            );

        if (
            dto.quantity >
            bin.reservedQuantity
        ) {
            throw new ConflictException(
                'Release quantity exceeds reserved inventory',
            );
        }

        const updated =
            await this.prisma.db.orm.public.Bin
                .where({
                    id: binId,
                })
                .update({
                    reservedQuantity:
                        bin.reservedQuantity -
                        dto.quantity,
                });

        if (!updated) {
            throw new NotFoundException(
                'Bin not found',
            );
        }

        await this.createMovement(
            binId,
            bin.perfumeId!,
            'RELEASE',
            dto.quantity,
            dto.note,
            dto.orderId,
        );

        return {
            success: true,

            inventory:
                this.buildInventoryState(
                    updated,
                ),
        };
    }

    /**
     * Confirms physical retrieval of reserved inventory.
     *
     * A successful pick decreases both physical stock
     * and the reserved quantity.
     *
     * @param binId Unique identifier of the bin.
     * @param dto Pick information.
     * @returns Updated inventory state.
     */
    async pick(
        binId: string,
        dto: PickInventoryDto,
    ) {
        const bin =
            await this.ensureAssignedBin(
                binId,
            );

        if (
            dto.quantity >
            bin.reservedQuantity
        ) {
            throw new ConflictException(
                'Pick quantity exceeds reserved inventory',
            );
        }

        if (
            dto.quantity >
            bin.quantity
        ) {
            throw new ConflictException(
                'Pick quantity exceeds physical inventory',
            );
        }

        const updated =
            await this.prisma.db.orm.public.Bin
                .where({
                    id: binId,
                })
                .update({
                    quantity:
                        bin.quantity -
                        dto.quantity,

                    reservedQuantity:
                        bin.reservedQuantity -
                        dto.quantity,
                });

        if (!updated) {
            throw new NotFoundException(
                'Bin not found',
            );
        }

        await this.createMovement(
            binId,
            bin.perfumeId!,
            'PICK',
            dto.quantity,
            dto.note,
            dto.orderId,
        );

        return {
            success: true,

            inventory:
                this.buildInventoryState(
                    updated,
                ),
        };
    }

    /**
     * Corrects the physical inventory quantity of a bin.
     *
     * The new quantity cannot be lower than the reserved
     * quantity and cannot exceed bin capacity.
     *
     * @param binId Unique identifier of the bin.
     * @param dto Inventory adjustment information.
     * @returns Updated inventory state and adjustment details.
     */
    async adjust(
        binId: string,
        dto: AdjustInventoryDto,
    ) {
        const bin =
            await this.ensureAssignedBin(
                binId,
            );

        if (
            dto.quantity <
            bin.reservedQuantity
        ) {
            throw new ConflictException(
                'Adjusted quantity cannot be lower than reserved inventory',
            );
        }

        if (
            bin.capacity !== null &&
            dto.quantity >
            bin.capacity
        ) {
            throw new ConflictException(
                'Adjusted quantity exceeds bin capacity',
            );
        }

        const difference =
            dto.quantity -
            bin.quantity;

        if (
            difference ===
            0
        ) {
            throw new BadRequestException(
                'Inventory quantity is already equal to the requested value',
            );
        }

        const updated =
            await this.prisma.db.orm.public.Bin
                .where({
                    id: binId,
                })
                .update({
                    quantity:
                        dto.quantity,
                });

        if (!updated) {
            throw new NotFoundException(
                'Bin not found',
            );
        }

        await this.createMovement(
            binId,
            bin.perfumeId!,
            'ADJUSTMENT',
            difference,
            dto.note,
            undefined,
        );

        return {
            success: true,

            adjustment: {
                previousQuantity:
                    bin.quantity,

                newQuantity:
                    dto.quantity,

                difference,
            },

            inventory:
                this.buildInventoryState(
                    updated,
                ),
        };
    }

    /**
     * Creates an inventory movement record.
     *
     * InventoryMovement stores changes as deltas:
     *
     * RESTOCK:
     * stockDelta is positive.
     *
     * RESERVE:
     * reservedDelta is positive.
     *
     * RELEASE:
     * reservedDelta is negative.
     *
     * PICK:
     * stockDelta and reservedDelta are negative.
     *
     * ADJUSTMENT:
     * stockDelta may be positive or negative.
     *
     * @param binId Storage bin identifier.
     * @param perfumeId Perfume identifier.
     * @param type Inventory movement type.
     * @param quantity Quantity involved in the operation.
     * @param note Optional administrative note.
     * @param orderId Optional related order identifier.
     * @returns The created inventory movement.
     */
    private async createMovement(
        binId: string,
        perfumeId: string,
        type:
            | 'RESTOCK'
            | 'RESERVE'
            | 'RELEASE'
            | 'PICK'
            | 'ADJUSTMENT',
        quantity: number,
        note?: string,
        orderId?: string,
    ) {
        let stockDelta =
            0;

        let reservedDelta =
            0;

        switch (type) {
            case 'RESTOCK':
                stockDelta =
                    quantity;
                break;

            case 'RESERVE':
                reservedDelta =
                    quantity;
                break;

            case 'RELEASE':
                reservedDelta =
                    -quantity;
                break;

            case 'PICK':
                stockDelta =
                    -quantity;

                reservedDelta =
                    -quantity;
                break;

            case 'ADJUSTMENT':
                stockDelta =
                    quantity;
                break;
        }

        return this.prisma.db.orm.public.InventoryMovement.create({
            binId,

            perfumeId,

            orderId:
                orderId ??
                null,

            type,

            stockDelta,

            reservedDelta,

            note:
                this.normalizeOptionalString(
                    note,
                ),
        });
    }

    /**
     * Ensures that a storage bin exists.
     *
     * @param binId Unique identifier of the bin.
     * @returns The existing bin.
     */
    private async ensureBinExists(
        binId: string,
    ) {
        const bin =
            await this.prisma.db.orm.public.Bin.first({
                id: binId,
            });

        if (!bin) {
            throw new NotFoundException(
                'Bin not found',
            );
        }

        return bin;
    }

    /**
     * Ensures that a storage bin exists and has
     * an assigned perfume.
     *
     * @param binId Unique identifier of the bin.
     * @returns The assigned storage bin.
     */
    private async ensureAssignedBin(
        binId: string,
    ) {
        const bin =
            await this.ensureBinExists(
                binId,
            );

        if (!bin.perfumeId) {
            throw new BadRequestException(
                'The bin must have an assigned perfume before inventory can be modified',
            );
        }

        return bin;
    }

    /**
     * Adds calculated inventory information to a bin.
     *
     * @param bin Storage bin record.
     * @returns Bin record with calculated inventory values.
     */
    private buildInventoryState<
        T extends {
            quantity: number;
            reservedQuantity: number;
            capacity: number | null;
        },
    >(
        bin: T,
    ) {
        return {
            ...bin,

            availableQuantity:
                Math.max(
                    0,
                    bin.quantity -
                    bin.reservedQuantity,
                ),

            remainingCapacity:
                bin.capacity === null
                    ? null
                    : Math.max(
                        0,
                        bin.capacity -
                        bin.quantity,
                    ),
        };
    }

    /**
     * Creates a consistent paginated response.
     *
     * @param records Records to paginate.
     * @param requestedPage Requested page number.
     * @param limit Maximum records per page.
     * @param key Response property containing the records.
     * @returns Paginated response.
     */
    private paginate<T>(
        records: T[],
        requestedPage: number,
        limit: number,
        key: string,
    ) {
        const total =
            records.length;

        const totalPages =
            total === 0
                ? 0
                : Math.ceil(
                    total /
                    limit,
                );

        const page =
            totalPages === 0
                ? 1
                : Math.min(
                    requestedPage,
                    totalPages,
                );

        const start =
            (page - 1) *
            limit;

        return {
            success: true,

            pagination: {
                page,

                limit,

                total,

                totalPages,

                hasNextPage:
                    page <
                    totalPages,

                hasPreviousPage:
                    page >
                    1,
            },

            [key]:
                records.slice(
                    start,
                    start +
                    limit,
                ),
        };
    }

    /**
     * Normalizes optional text values before storage.
     *
     * Empty strings are converted to null.
     *
     * @param value Optional text value.
     * @returns Normalized value or null.
     */
    private normalizeOptionalString(
        value?: string,
    ) {
        if (
            value ===
            undefined
        ) {
            return null;
        }

        const normalized =
            value.trim();

        return (
            normalized ||
            null
        );
    }
}