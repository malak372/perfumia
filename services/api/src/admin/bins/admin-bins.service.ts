/**
 * @file admin-bins.service.ts
 * @description
 * Provides administrative business logic for PERFUMIA storage bins.
 *
 * Supports bin creation, retrieval, filtering, pagination,
 * perfume assignment, marker management, position validation,
 * and inventory-state inspection.
 *
 * Inventory quantities are not directly modified here. Quantity
 * changes are handled through the inventory management feature
 * to preserve movement history and stock consistency.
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
    AdminBinsQueryDto,
} from './dto/admin-bins-query.dto.js';

import {
    CreateAdminBinDto,
} from './dto/create-admin-bin.dto.js';

import {
    UpdateAdminBinDto,
} from './dto/update-admin-bin.dto.js';

@Injectable()
export class AdminBinsService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }

    /**
     * Creates a new physical storage bin.
     */
    async create(
        dto: CreateAdminBinDto,
    ) {
        const code =
            this.normalizeRequiredString(
                dto.code,
                'Code',
            ).toUpperCase();

        const markerValue =
            this.normalizeRequiredString(
                dto.markerValue,
                'Marker value',
            );

        await this.ensureCodeAvailable(
            code,
        );

        await this.ensureMarkerAvailable(
            markerValue,
        );

        await this.ensurePositionAvailable(
            dto.row,
            dto.column,
        );

        if (dto.perfumeId) {
            await this.ensurePerfumeExists(
                dto.perfumeId,
            );
        }

        const bin =
            await this.prisma.db.orm.public.Bin.create({
                code,

                row:
                    dto.row,

                column:
                    dto.column,

                markerType:
                    dto.markerType ??
                    'ARUCO',

                markerValue,

                markerImagePath:
                    this.normalizeOptionalString(
                        dto.markerImagePath,
                    ),

                capacity:
                    dto.capacity ??
                    null,

                quantity: 0,

                reservedQuantity: 0,

                perfumeId:
                    dto.perfumeId ??
                    null,
            });

        return {
            success: true,
            bin,
        };
    }

    /**
     * Retrieves bins using administrative filtering and pagination.
     */
    async findAll(
        query: AdminBinsQueryDto,
    ) {
        const bins =
            await this.prisma.db.orm.public.Bin.all();

        let filtered =
            bins;

        if (
            query.assignment ===
            'assigned'
        ) {
            filtered =
                filtered.filter(
                    (bin) =>
                        bin.perfumeId !== null,
                );
        }

        if (
            query.assignment ===
            'unassigned'
        ) {
            filtered =
                filtered.filter(
                    (bin) =>
                        bin.perfumeId === null,
                );
        }

        if (query.markerType) {
            filtered =
                filtered.filter(
                    (bin) =>
                        bin.markerType ===
                        query.markerType,
                );
        }

        if (query.row !== undefined) {
            filtered =
                filtered.filter(
                    (bin) =>
                        bin.row ===
                        query.row,
                );
        }

        if (
            query.column !==
            undefined
        ) {
            filtered =
                filtered.filter(
                    (bin) =>
                        bin.column ===
                        query.column,
                );
        }

        if (
            query.stock ===
            'empty'
        ) {
            filtered =
                filtered.filter(
                    (bin) =>
                        bin.quantity === 0,
                );
        }

        if (
            query.stock ===
            'full'
        ) {
            filtered =
                filtered.filter(
                    (bin) =>
                        bin.capacity !== null &&
                        bin.quantity >=
                        bin.capacity,
                );
        }

        if (
            query.stock ===
            'available'
        ) {
            filtered =
                filtered.filter(
                    (bin) =>
                        bin.quantity -
                        bin.reservedQuantity >
                        0,
                );
        }

        if (query.search) {
            const search =
                query.search
                    .trim()
                    .toLowerCase();

            if (search) {
                filtered =
                    filtered.filter(
                        (bin) =>
                            bin.code
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||
                            bin.markerValue
                                .toLowerCase()
                                .includes(
                                    search,
                                ),
                    );
            }
        }

        filtered.sort(
            (a, b) => {
                if (a.row !== b.row) {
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

        const total =
            filtered.length;

        const page =
            query.page ?? 1;

        const limit =
            query.limit ?? 20;

        const totalPages =
            total === 0
                ? 0
                : Math.ceil(
                    total / limit,
                );

        const safePage =
            totalPages === 0
                ? 1
                : Math.min(
                    page,
                    totalPages,
                );

        const start =
            (safePage - 1) *
            limit;

        const paginated =
            filtered.slice(
                start,
                start + limit,
            );

        return {
            success: true,

            pagination: {
                page:
                    safePage,

                limit,

                total,

                totalPages,

                hasNextPage:
                    safePage <
                    totalPages,

                hasPreviousPage:
                    safePage > 1,
            },

            bins:
                paginated.map(
                    (bin) =>
                        this.withInventoryState(
                            bin,
                        ),
                ),
        };
    }

    /**
     * Retrieves one bin and its related perfume and inventory history.
     */
    async findOne(
        id: string,
    ) {
        const bin =
            await this.ensureBinExists(
                id,
            );

        const [
            perfume,
            inventoryMovements,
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
                        binId: id,
                    })
                    .all(),
            ]);

        return {
            success: true,

            bin:
                this.withInventoryState(
                    bin,
                ),

            perfume,

            inventoryMovements,
        };
    }

    /**
     * Updates bin metadata without directly modifying stock.
     */
    async update(
        id: string,
        dto: UpdateAdminBinDto,
    ) {
        const current =
            await this.ensureBinExists(
                id,
            );

        if (dto.code !== undefined) {
            const code =
                this.normalizeRequiredString(
                    dto.code,
                    'Code',
                ).toUpperCase();

            await this.ensureCodeAvailable(
                code,
                id,
            );
        }

        if (
            dto.markerValue !==
            undefined
        ) {
            const markerValue =
                this.normalizeRequiredString(
                    dto.markerValue,
                    'Marker value',
                );

            await this.ensureMarkerAvailable(
                markerValue,
                id,
            );
        }

        const nextRow =
            dto.row ??
            current.row;

        const nextColumn =
            dto.column ??
            current.column;

        if (
            nextRow !== current.row ||
            nextColumn !== current.column
        ) {
            await this.ensurePositionAvailable(
                nextRow,
                nextColumn,
                id,
            );
        }

        if (
            dto.capacity !==
            undefined &&
            dto.capacity <
            current.quantity
        ) {
            throw new BadRequestException(
                'Bin capacity cannot be lower than the current quantity',
            );
        }

        const updateData: {
            code?: string;
            row?: number;
            column?: number;
            markerType?:
            | 'ARUCO'
            | 'QR';
            markerValue?: string;
            markerImagePath?:
            | string
            | null;
            capacity?: number;
        } = {};

        if (dto.code !== undefined) {
            updateData.code =
                this.normalizeRequiredString(
                    dto.code,
                    'Code',
                ).toUpperCase();
        }

        if (dto.row !== undefined) {
            updateData.row =
                dto.row;
        }

        if (
            dto.column !==
            undefined
        ) {
            updateData.column =
                dto.column;
        }

        if (
            dto.markerType !==
            undefined
        ) {
            updateData.markerType =
                dto.markerType;
        }

        if (
            dto.markerValue !==
            undefined
        ) {
            updateData.markerValue =
                this.normalizeRequiredString(
                    dto.markerValue,
                    'Marker value',
                );
        }

        if (
            dto.markerImagePath !==
            undefined
        ) {
            updateData.markerImagePath =
                this.normalizeOptionalString(
                    dto.markerImagePath,
                );
        }

        if (
            dto.capacity !==
            undefined
        ) {
            updateData.capacity =
                dto.capacity;
        }

        if (
            Object.keys(
                updateData,
            ).length === 0
        ) {
            throw new BadRequestException(
                'No valid fields were provided for update',
            );
        }

        const bin =
            await this.prisma.db.orm.public.Bin
                .where({
                    id,
                })
                .update(
                    updateData,
                );

        if (!bin) {
            throw new NotFoundException(
                'Bin not found',
            );
        }

        return {
            success: true,

            bin:
                this.withInventoryState(
                    bin,
                ),
        };
    }

    /**
     * Assigns a perfume to a bin.
     *
     * A bin containing stock cannot be reassigned to a different
     * perfume because doing so would invalidate inventory history.
     */
    async assignPerfume(
        id: string,
        perfumeId: string,
    ) {
        const bin =
            await this.ensureBinExists(
                id,
            );

        await this.ensurePerfumeExists(
            perfumeId,
        );

        if (
            bin.perfumeId ===
            perfumeId
        ) {
            return {
                success: true,

                bin:
                    this.withInventoryState(
                        bin,
                    ),
            };
        }

        if (
            bin.quantity > 0 ||
            bin.reservedQuantity > 0
        ) {
            throw new ConflictException(
                'A bin containing inventory cannot be reassigned to another perfume',
            );
        }

        const updated =
            await this.prisma.db.orm.public.Bin
                .where({
                    id,
                })
                .update({
                    perfumeId,
                });

        if (!updated) {
            throw new NotFoundException(
                'Bin not found',
            );
        }

        return {
            success: true,

            bin:
                this.withInventoryState(
                    updated,
                ),
        };
    }

    /**
     * Removes the perfume assignment from an empty bin.
     */
    async unassignPerfume(
        id: string,
    ) {
        const bin =
            await this.ensureBinExists(
                id,
            );

        if (
            bin.quantity > 0 ||
            bin.reservedQuantity > 0
        ) {
            throw new ConflictException(
                'A bin containing inventory cannot be unassigned',
            );
        }

        const updated =
            await this.prisma.db.orm.public.Bin
                .where({
                    id,
                })
                .update({
                    perfumeId: null,
                });

        if (!updated) {
            throw new NotFoundException(
                'Bin not found',
            );
        }

        return {
            success: true,

            bin:
                this.withInventoryState(
                    updated,
                ),
        };
    }

    /**
     * Resolves a bin using the marker detected by the camera.
     *
     * This provides the administrative verification logic that will
     * later be used by the gantry/hardware workflow.
     */
    async findByMarker(
        markerValue: string,
    ) {
        const normalized =
            this.normalizeRequiredString(
                markerValue,
                'Marker value',
            );

        const bin =
            await this.prisma.db.orm.public.Bin.first({
                markerValue:
                    normalized,
            });

        if (!bin) {
            throw new NotFoundException(
                'No bin is assigned to this marker',
            );
        }

        const perfume =
            bin.perfumeId
                ? await this.prisma.db.orm.public.Perfume.first({
                    id:
                        bin.perfumeId,
                })
                : null;

        return {
            success: true,

            verified: true,

            bin:
                this.withInventoryState(
                    bin,
                ),

            perfume,
        };
    }

    /**
     * Ensures that a bin exists.
     */
    private async ensureBinExists(
        id: string,
    ) {
        const bin =
            await this.prisma.db.orm.public.Bin.first({
                id,
            });

        if (!bin) {
            throw new NotFoundException(
                'Bin not found',
            );
        }

        return bin;
    }

    /**
     * Ensures that a perfume exists.
     */
    private async ensurePerfumeExists(
        id: string,
    ) {
        const perfume =
            await this.prisma.db.orm.public.Perfume.first({
                id,
            });

        if (!perfume) {
            throw new NotFoundException(
                'Perfume not found',
            );
        }

        return perfume;
    }

    /**
     * Prevents duplicate bin codes.
     */
    private async ensureCodeAvailable(
        code: string,
        excludeId?: string,
    ) {
        const existing =
            await this.prisma.db.orm.public.Bin.first({
                code,
            });

        if (
            existing &&
            existing.id !== excludeId
        ) {
            throw new ConflictException(
                'A bin with this code already exists',
            );
        }
    }

    /**
     * Prevents duplicate QR or ArUco marker values.
     */
    private async ensureMarkerAvailable(
        markerValue: string,
        excludeId?: string,
    ) {
        const existing =
            await this.prisma.db.orm.public.Bin.first({
                markerValue,
            });

        if (
            existing &&
            existing.id !== excludeId
        ) {
            throw new ConflictException(
                'This marker is already assigned to another bin',
            );
        }
    }

    /**
     * Ensures that only one bin occupies each physical grid position.
     */
    private async ensurePositionAvailable(
        row: number,
        column: number,
        excludeId?: string,
    ) {
        const bins =
            await this.prisma.db.orm.public.Bin
                .where({
                    row,
                })
                .all();

        const existing =
            bins.find(
                (bin) =>
                    bin.column ===
                    column,
            );

        if (
            existing &&
            existing.id !== excludeId
        ) {
            throw new ConflictException(
                'Another bin already occupies this row and column',
            );
        }
    }

    /**
     * Adds calculated inventory information to a bin response.
     */
    private withInventoryState<
        T extends {
            quantity: number;
            reservedQuantity: number;
            capacity: number | null;
        },
    >(
        bin: T,
    ) {
        const availableQuantity =
            Math.max(
                0,
                bin.quantity -
                bin.reservedQuantity,
            );

        const remainingCapacity =
            bin.capacity === null
                ? null
                : Math.max(
                    0,
                    bin.capacity -
                    bin.quantity,
                );

        return {
            ...bin,

            inventoryState: {
                availableQuantity,
                remainingCapacity,

                empty:
                    bin.quantity === 0,

                full:
                    bin.capacity !== null &&
                    bin.quantity >=
                    bin.capacity,
            },
        };
    }

    /**
     * Normalizes required string values.
     */
    private normalizeRequiredString(
        value: string,
        fieldName: string,
    ) {
        const normalized =
            value.trim();

        if (!normalized) {
            throw new BadRequestException(
                `${fieldName} cannot be empty`,
            );
        }

        return normalized;
    }

    /**
     * Normalizes optional string values.
     */
    private normalizeOptionalString(
        value?: string,
    ) {
        if (value === undefined) {
            return null;
        }

        const normalized =
            value.trim();

        return normalized ||
            null;
    }
}