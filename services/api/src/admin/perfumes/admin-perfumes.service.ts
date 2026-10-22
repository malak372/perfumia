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

import { randomBytes } from 'node:crypto';
import { PerfumeArabicService } from '../../user/perfumes/perfume-arabic.service.js';

import type {
    Numeric,
} from '@prisma/orm-postgres/target/codec-types';

import {
    PrismaService,
} from '../../prisma/prisma.service.js';

import {
    StorageService,
} from '../../storage/storage.service.js';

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
        private readonly storage: StorageService,
        private readonly arabic: PerfumeArabicService,
    ) { }

    /**
     * Adds the public Supabase Storage URL used by the web applications.
     * The database remains the source of truth; the URL is derived from
     * imageStoragePath and is never hard-coded in the frontend.
     */
    private withImage(perfume: any) {
        return {
            ...perfume,
            imageUrl: perfume.imageStoragePath
                ? this.storage.getPublicUrl(
                    'perfume-images',
                    perfume.imageStoragePath,
                ).publicUrl
                : null,
        };
    }

    /** Generate and persist a translation of the saved English text (admin only). */
    async generateArabicDescription(id: string) {
        return this.arabic.generate(id);
    }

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
        if (dto.productionDate && dto.expirationDate && dto.expirationDate < dto.productionDate) {
            throw new BadRequestException('Expiration date cannot be earlier than production date');
        }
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

                collection: this.normalizeOptionalString(dto.collection),
                size: this.normalizeOptionalString(dto.size),
                gender: this.normalizeOptionalString(dto.gender),
                country: this.normalizeOptionalString(dto.country),
                referenceCode: this.normalizeOptionalString(dto.referenceCode),
                barcode: this.normalizeOptionalString(dto.barcode),
                productionDate: this.normalizeOptionalString(dto.productionDate),
                expirationDate: this.normalizeOptionalString(dto.expirationDate),
                shortDescription: this.normalizeOptionalString(dto.shortDescription),
                active: true,
            });

        let translationWarning: string | null = null;
        if (String(perfume.description || '').trim()) {
            try { await this.arabic.generate(perfume.id); }
            catch { translationWarning = 'Arabic translation is not ready yet. Use Generate Arabic to retry.'; }
        }
        return {
            success: true,
            perfume: this.arabic.attach(this.withImage(perfume), await this.arabic.all()),
            translationWarning,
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

        const storedArabic = await this.arabic.all();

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
                paginated.map(
                    (perfume) => this.arabic.attach(this.withImage(perfume), storedArabic),
                ),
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

            perfume: this.withImage(perfume),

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
        if (dto.productionDate && dto.expirationDate && dto.expirationDate < dto.productionDate) {
            throw new BadRequestException('Expiration date cannot be earlier than production date');
        }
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
            collection?: string | null;
            size?: string | null;
            gender?: string | null;
            country?: string | null;
            referenceCode?: string | null;
            barcode?: string | null;
            productionDate?: string | null;
            expirationDate?: string | null;
            shortDescription?: string | null;
            active?: boolean;
        } = {};

        if (dto.collection !== undefined) {
            updateData.collection = this.normalizeOptionalString(dto.collection);
        }

        if (dto.size !== undefined) {
            updateData.size = this.normalizeOptionalString(dto.size);
        }

        if (dto.gender !== undefined) {
            updateData.gender = this.normalizeOptionalString(dto.gender);
        }

        if (dto.country !== undefined) {
            updateData.country = this.normalizeOptionalString(dto.country);
        }

        if (dto.referenceCode !== undefined) {
            updateData.referenceCode = this.normalizeOptionalString(dto.referenceCode);
        }

        if (dto.barcode !== undefined) {
            updateData.barcode = this.normalizeOptionalString(dto.barcode);
        }

        if (dto.productionDate !== undefined) {
            updateData.productionDate = this.normalizeOptionalString(dto.productionDate);
        }
        if (dto.expirationDate !== undefined) {
            updateData.expirationDate = this.normalizeOptionalString(dto.expirationDate);
        }
        if (dto.shortDescription !== undefined) {
            updateData.shortDescription = this.normalizeOptionalString(dto.shortDescription);
        }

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

        let translationWarning: string | null = null;
        if (dto.description !== undefined && String(perfume.description || '').trim()) {
            try { await this.arabic.generate(id); }
            catch { translationWarning = 'Arabic translation is not ready yet. Use Generate Arabic to retry.'; }
        }
        return {
            success: true,
            perfume: this.arabic.attach(this.withImage(perfume), await this.arabic.all()),
            translationWarning,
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
            perfume: this.withImage(perfume),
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
            perfume: this.withImage(perfume),
        };
    }

    /**
     * Uploads or replaces the image of a perfume in Supabase Storage.
     * Only common web image formats are accepted and files are capped at 8 MB.
     */
    async uploadImage(
        id: string,
        file: any,
    ) {
        const perfume = await this.ensureExists(id);

        if (!file?.buffer || !file?.mimetype) {
            throw new BadRequestException(
                'Perfume image file is required',
            );
        }

        const allowedTypes = new Map<string, string>([
            ['image/jpeg', 'jpg'],
            ['image/png', 'png'],
            ['image/webp', 'webp'],
        ]);

        const extension = allowedTypes.get(file.mimetype);

        if (!extension) {
            throw new BadRequestException(
                'Only JPG, PNG, and WEBP perfume images are supported',
            );
        }

        if (file.buffer.byteLength > 8 * 1024 * 1024) {
            throw new BadRequestException(
                'Perfume image must be 8 MB or smaller',
            );
        }

        const storagePath =
            `${id}/${Date.now()}-${randomBytes(6).toString('hex')}.${extension}`;

        await this.storage.uploadFile({
            bucket: 'perfume-images',
            path: storagePath,
            buffer: file.buffer,
            contentType: file.mimetype,
            upsert: false,
        });

        let updated: any;

        try {
            updated = await this.prisma.db.orm.public.Perfume
                .where({ id })
                .update({
                    imageStoragePath: storagePath,
                });
        } catch (error) {
            try {
                await this.storage.removeFile(
                    'perfume-images',
                    storagePath,
                );
            } catch {
                // Best-effort cleanup when persistence fails.
            }
            throw error;
        }

        if (!updated) {
            throw new NotFoundException(
                'Perfume not found',
            );
        }

        if (
            perfume.imageStoragePath &&
            perfume.imageStoragePath !== storagePath
        ) {
            try {
                await this.storage.removeFile(
                    'perfume-images',
                    perfume.imageStoragePath,
                );
            } catch {
                // The new image is already persisted; stale-file cleanup is best effort.
            }
        }

        return {
            success: true,
            perfume: this.withImage(updated),
        };
    }

    /**
     * Removes the currently assigned perfume image from storage and the DB.
     */
    async removeImage(
        id: string,
    ) {
        const perfume = await this.ensureExists(id);

        const updated = await this.prisma.db.orm.public.Perfume
            .where({ id })
            .update({
                imageStoragePath: null,
            });

        if (!updated) {
            throw new NotFoundException(
                'Perfume not found',
            );
        }

        if (perfume.imageStoragePath) {
            try {
                await this.storage.removeFile(
                    'perfume-images',
                    perfume.imageStoragePath,
                );
            } catch {
                // DB state is authoritative; cleanup can be retried later.
            }
        }

        return {
            success: true,
            perfume: this.withImage(updated),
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
        value?: string | null,
    ) {
        if (value == null) {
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