/**
 * @file admin-perfumes.service.ts
 * @description
 * Provides the business logic for administrative perfume management
 * in the PERFUMIA system. Supports perfume creation, retrieval,
 * filtering, pagination, updates, activation, deactivation,
 * inventory inspection, and input normalization.
 *
 * @author Eman
 */

import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import type {
    Numeric,
} from '@prisma/orm-postgres/target/codec-types';

import {
    PrismaService,
} from '../../prisma/prisma.service.js';

import {
    AdminPerfumesQueryDto,
} from './dto/admin-perfumes-query.dto.js';

import {
    CreateAdminPerfumeDto,
} from './dto/create-admin-perfume.dto.js';

import {
    UpdateAdminPerfumeDto,
} from './dto/update-admin-perfume.dto.js';

/**
 * Service responsible for administrative perfume management.
 *
 * Handles perfume records, validates and normalizes incoming data,
 * prevents duplicate SKUs, provides filtering and pagination,
 * and exposes inventory information associated with each perfume.
 */
@Injectable()
export class AdminPerfumesService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }

    /**
     * Creates a new perfume.
     *
     * Normalizes required fields and ensures that the provided SKU
     * is unique before creating the perfume record.
     *
     * @param dto Data required to create the perfume.
     * @returns The newly created perfume.
     * @throws ConflictException If the SKU already exists.
     */
    async create(
        dto: CreateAdminPerfumeDto,
    ) {
        const sku =
            this.normalizeRequiredString(
                dto.sku,
                'SKU',
            ).toUpperCase();

        const existing =
            await this.prisma.db.orm.public.Perfume.first({
                sku,
            });

        if (existing) {
            throw new ConflictException(
                'A perfume with this SKU already exists',
            );
        }

        const perfume =
            await this.prisma.db.orm.public.Perfume.create({
                sku,

                name:
                    this.normalizeRequiredString(
                        dto.name,
                        'Name',
                    ),

                brand:
                    this.normalizeRequiredString(
                        dto.brand,
                        'Brand',
                    ),

                price:
                    this.toDatabasePrice(
                        dto.price,
                    ),

                fragranceFamily:
                    this.normalizeRequiredString(
                        dto.fragranceFamily,
                        'Fragrance family',
                    ),

                notes:
                    this.normalizeStringArray(
                        dto.notes,
                    ),

                tags:
                    this.normalizeStringArray(
                        dto.tags,
                    ),

                intensity:
                    dto.intensity ?? null,

                longevity:
                    dto.longevity ?? null,

                description:
                    this.normalizeOptionalString(
                        dto.description,
                    ),

                imageStoragePath:
                    this.normalizeOptionalString(
                        dto.imageStoragePath,
                    ),

                active: true,
            });

        return {
            success: true,
            perfume,
        };
    }

    /**
     * Retrieves perfumes using administrative filtering options.
     *
     * Supports filtering by status, brand, fragrance family,
     * intensity, longevity, and search text.
     *
     * @param query Filtering, search, and pagination parameters.
     * @returns Paginated perfume records and pagination metadata.
     */
    async findAll(
        query: AdminPerfumesQueryDto,
    ) {
        const perfumes =
            await this.prisma.db.orm.public.Perfume.all();

        let filtered =
            perfumes;

        if (
            query.status ===
            'active'
        ) {
            filtered =
                filtered.filter(
                    (perfume) =>
                        perfume.active,
                );
        }

        if (
            query.status ===
            'inactive'
        ) {
            filtered =
                filtered.filter(
                    (perfume) =>
                        !perfume.active,
                );
        }

        if (query.brand) {
            const brand =
                query.brand
                    .trim()
                    .toLowerCase();

            filtered =
                filtered.filter(
                    (perfume) =>
                        perfume.brand
                            .toLowerCase() ===
                        brand,
                );
        }

        if (
            query.fragranceFamily
        ) {
            const family =
                query.fragranceFamily
                    .trim()
                    .toLowerCase();

            filtered =
                filtered.filter(
                    (perfume) =>
                        perfume.fragranceFamily
                            .toLowerCase() ===
                        family,
                );
        }

        if (query.intensity) {
            filtered =
                filtered.filter(
                    (perfume) =>
                        perfume.intensity ===
                        query.intensity,
                );
        }

        if (query.longevity) {
            filtered =
                filtered.filter(
                    (perfume) =>
                        perfume.longevity ===
                        query.longevity,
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
                        (perfume) =>
                            perfume.sku
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||
                            perfume.name
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||
                            perfume.brand
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||
                            perfume.fragranceFamily
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||
                            perfume.tags.some(
                                (tag) =>
                                    tag
                                        .toLowerCase()
                                        .includes(
                                            search,
                                        ),
                            ) ||
                            perfume.notes.some(
                                (note) =>
                                    note
                                        .toLowerCase()
                                        .includes(
                                            search,
                                        ),
                            ),
                    );
            }
        }

        filtered.sort(
            (a, b) =>
                a.name.localeCompare(
                    b.name,
                ),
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

            perfumes:
                paginated,
        };
    }

    /**
     * Retrieves a specific perfume together with its inventory details.
     *
     * Bin records and inventory movements are retrieved concurrently.
     *
     * @param id Unique identifier of the perfume.
     * @returns Perfume information and associated inventory data.
     */
    async findOne(
        id: string,
    ) {
        const perfume =
            await this.ensureExists(
                id,
            );

        const [
            bins,
            inventoryMovements,
        ] =
            await Promise.all([
                this.prisma.db.orm.public.Bin
                    .where({
                        perfumeId: id,
                    })
                    .all(),

                this.prisma.db.orm.public.InventoryMovement
                    .where({
                        perfumeId: id,
                    })
                    .all(),
            ]);

        const totalQuantity =
            bins.reduce(
                (
                    total,
                    bin,
                ) =>
                    total +
                    bin.quantity,
                0,
            );

        const reservedQuantity =
            bins.reduce(
                (
                    total,
                    bin,
                ) =>
                    total +
                    bin.reservedQuantity,
                0,
            );

        return {
            success: true,

            perfume,

            inventory: {
                bins:
                    bins.length,

                quantity:
                    totalQuantity,

                reservedQuantity,

                availableQuantity:
                    totalQuantity -
                    reservedQuantity,
            },

            bins,

            inventoryMovements,
        };
    }

    /**
     * Updates an existing perfume.
     *
     * Only fields provided in the request are included in the update.
     *
     * @param id Unique identifier of the perfume.
     * @param dto Perfume information to update.
     * @returns The updated perfume.
     */
    async update(
        id: string,
        dto: UpdateAdminPerfumeDto,
    ) {
        await this.ensureExists(
            id,
        );

        if (dto.sku !== undefined) {
            const sku =
                this.normalizeRequiredString(
                    dto.sku,
                    'SKU',
                ).toUpperCase();

            const existing =
                await this.prisma.db.orm.public.Perfume.first({
                    sku,
                });

            if (
                existing &&
                existing.id !== id
            ) {
                throw new ConflictException(
                    'A perfume with this SKU already exists',
                );
            }
        }

        const updateData: {
            sku?: string;
            name?: string;
            brand?: string;
            price?: Numeric<10, 2>;
            fragranceFamily?: string;
            notes?: string[];
            tags?: string[];
            intensity?:
            | 'LIGHT'
            | 'MEDIUM'
            | 'STRONG';
            longevity?:
            | 'SHORT'
            | 'MODERATE'
            | 'LONG';
            description?: string | null;
            imageStoragePath?: string | null;
            active?: boolean;
        } = {};

        if (dto.sku !== undefined) {
            updateData.sku =
                this.normalizeRequiredString(
                    dto.sku,
                    'SKU',
                ).toUpperCase();
        }

        if (dto.name !== undefined) {
            updateData.name =
                this.normalizeRequiredString(
                    dto.name,
                    'Name',
                );
        }

        if (dto.brand !== undefined) {
            updateData.brand =
                this.normalizeRequiredString(
                    dto.brand,
                    'Brand',
                );
        }

        if (dto.price !== undefined) {
            updateData.price =
                this.toDatabasePrice(
                    dto.price,
                );
        }

        if (
            dto.fragranceFamily !==
            undefined
        ) {
            updateData.fragranceFamily =
                this.normalizeRequiredString(
                    dto.fragranceFamily,
                    'Fragrance family',
                );
        }

        if (dto.notes !== undefined) {
            updateData.notes =
                this.normalizeStringArray(
                    dto.notes,
                );
        }

        if (dto.tags !== undefined) {
            updateData.tags =
                this.normalizeStringArray(
                    dto.tags,
                );
        }

        if (
            dto.intensity !==
            undefined
        ) {
            updateData.intensity =
                dto.intensity;
        }

        if (
            dto.longevity !==
            undefined
        ) {
            updateData.longevity =
                dto.longevity;
        }

        if (
            dto.description !==
            undefined
        ) {
            updateData.description =
                this.normalizeOptionalString(
                    dto.description,
                );
        }

        if (
            dto.imageStoragePath !==
            undefined
        ) {
            updateData.imageStoragePath =
                this.normalizeOptionalString(
                    dto.imageStoragePath,
                );
        }

        if (dto.active !== undefined) {
            updateData.active =
                dto.active;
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

        const perfume =
            await this.prisma.db.orm.public.Perfume
                .where({
                    id,
                })
                .update(
                    updateData,
                );

        if (!perfume) {
            throw new NotFoundException(
                'Perfume not found',
            );
        }

        return {
            success: true,
            perfume,
        };
    }

    /**
     * Activates a perfume.
     */
    async activate(
        id: string,
    ) {
        await this.ensureExists(
            id,
        );

        const perfume =
            await this.prisma.db.orm.public.Perfume
                .where({
                    id,
                })
                .update({
                    active: true,
                });

        if (!perfume) {
            throw new NotFoundException(
                'Perfume not found',
            );
        }

        return {
            success: true,
            perfume,
        };
    }

    /**
     * Deactivates a perfume without removing its database record.
     */
    async deactivate(
        id: string,
    ) {
        await this.ensureExists(
            id,
        );

        const perfume =
            await this.prisma.db.orm.public.Perfume
                .where({
                    id,
                })
                .update({
                    active: false,
                });

        if (!perfume) {
            throw new NotFoundException(
                'Perfume not found',
            );
        }

        return {
            success: true,
            perfume,
        };
    }

    /**
     * Verifies that a perfume exists.
     */
    private async ensureExists(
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
     * Converts an API number to the branded Numeric<10, 2>
     * representation expected by the Prisma ORM.
     */
    private toDatabasePrice(
        price: number,
    ): Numeric<10, 2> {
        if (
            !Number.isFinite(price) ||
            price < 0
        ) {
            throw new BadRequestException(
                'Price must be a valid non-negative number',
            );
        }

        const normalized =
            price.toFixed(2);

        return normalized as Numeric<10, 2>;
    }

    /**
     * Normalizes a required string.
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
     * Normalizes an optional string.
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

    /**
     * Normalizes an array of strings.
     */
    private normalizeStringArray(
        values: string[],
    ) {
        return [
            ...new Set(
                values
                    .map(
                        (value) =>
                            value
                                .trim()
                                .toLowerCase(),
                    )
                    .filter(Boolean),
            ),
        ];
    }
}