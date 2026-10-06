var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { BadRequestException, ConflictException, Injectable, NotFoundException, } from '@nestjs/common';
import { PrismaService, } from '../../prisma/prisma.service.js';
let AdminPerfumesService = class AdminPerfumesService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(dto) {
        const sku = this.normalizeRequiredString(dto.sku, 'SKU').toUpperCase();
        const existing = await this.prisma.db.orm.public.Perfume.first({
            sku,
        });
        if (existing) {
            throw new ConflictException('A perfume with this SKU already exists');
        }
        const perfume = await this.prisma.db.orm.public.Perfume.create({
            sku,
            name: this.normalizeRequiredString(dto.name, 'Name'),
            brand: this.normalizeRequiredString(dto.brand, 'Brand'),
            price: this.toDatabasePrice(dto.price),
            fragranceFamily: this.normalizeRequiredString(dto.fragranceFamily, 'Fragrance family'),
            notes: this.normalizeStringArray(dto.notes),
            tags: this.normalizeStringArray(dto.tags),
            intensity: dto.intensity ?? null,
            longevity: dto.longevity ?? null,
            description: this.normalizeOptionalString(dto.description),
            imageStoragePath: this.normalizeOptionalString(dto.imageStoragePath),
            active: true,
        });
        return {
            success: true,
            perfume,
        };
    }
    async findAll(query) {
        const perfumes = await this.prisma.db.orm.public.Perfume.all();
        let filtered = perfumes;
        if (query.status ===
            'active') {
            filtered =
                filtered.filter((perfume) => perfume.active);
        }
        if (query.status ===
            'inactive') {
            filtered =
                filtered.filter((perfume) => !perfume.active);
        }
        if (query.brand) {
            const brand = query.brand
                .trim()
                .toLowerCase();
            filtered =
                filtered.filter((perfume) => perfume.brand
                    .toLowerCase() ===
                    brand);
        }
        if (query.fragranceFamily) {
            const family = query.fragranceFamily
                .trim()
                .toLowerCase();
            filtered =
                filtered.filter((perfume) => perfume.fragranceFamily
                    .toLowerCase() ===
                    family);
        }
        if (query.intensity) {
            filtered =
                filtered.filter((perfume) => perfume.intensity ===
                    query.intensity);
        }
        if (query.longevity) {
            filtered =
                filtered.filter((perfume) => perfume.longevity ===
                    query.longevity);
        }
        if (query.search) {
            const search = query.search
                .trim()
                .toLowerCase();
            if (search) {
                filtered =
                    filtered.filter((perfume) => perfume.sku
                        .toLowerCase()
                        .includes(search) ||
                        perfume.name
                            .toLowerCase()
                            .includes(search) ||
                        perfume.brand
                            .toLowerCase()
                            .includes(search) ||
                        perfume.fragranceFamily
                            .toLowerCase()
                            .includes(search) ||
                        perfume.tags.some((tag) => tag
                            .toLowerCase()
                            .includes(search)) ||
                        perfume.notes.some((note) => note
                            .toLowerCase()
                            .includes(search)));
            }
        }
        filtered.sort((a, b) => a.name.localeCompare(b.name));
        const total = filtered.length;
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;
        const totalPages = total === 0
            ? 0
            : Math.ceil(total / limit);
        const safePage = totalPages === 0
            ? 1
            : Math.min(page, totalPages);
        const start = (safePage - 1) *
            limit;
        const paginated = filtered.slice(start, start + limit);
        return {
            success: true,
            pagination: {
                page: safePage,
                limit,
                total,
                totalPages,
                hasNextPage: safePage <
                    totalPages,
                hasPreviousPage: safePage > 1,
            },
            perfumes: paginated,
        };
    }
    async findOne(id) {
        const perfume = await this.ensureExists(id);
        const [bins, inventoryMovements,] = await Promise.all([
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
        const totalQuantity = bins.reduce((total, bin) => total +
            bin.quantity, 0);
        const reservedQuantity = bins.reduce((total, bin) => total +
            bin.reservedQuantity, 0);
        return {
            success: true,
            perfume,
            inventory: {
                bins: bins.length,
                quantity: totalQuantity,
                reservedQuantity,
                availableQuantity: totalQuantity -
                    reservedQuantity,
            },
            bins,
            inventoryMovements,
        };
    }
    async update(id, dto) {
        await this.ensureExists(id);
        if (dto.sku !== undefined) {
            const sku = this.normalizeRequiredString(dto.sku, 'SKU').toUpperCase();
            const existing = await this.prisma.db.orm.public.Perfume.first({
                sku,
            });
            if (existing &&
                existing.id !== id) {
                throw new ConflictException('A perfume with this SKU already exists');
            }
        }
        const updateData = {};
        if (dto.sku !== undefined) {
            updateData.sku =
                this.normalizeRequiredString(dto.sku, 'SKU').toUpperCase();
        }
        if (dto.name !== undefined) {
            updateData.name =
                this.normalizeRequiredString(dto.name, 'Name');
        }
        if (dto.brand !== undefined) {
            updateData.brand =
                this.normalizeRequiredString(dto.brand, 'Brand');
        }
        if (dto.price !== undefined) {
            updateData.price =
                this.toDatabasePrice(dto.price);
        }
        if (dto.fragranceFamily !==
            undefined) {
            updateData.fragranceFamily =
                this.normalizeRequiredString(dto.fragranceFamily, 'Fragrance family');
        }
        if (dto.notes !== undefined) {
            updateData.notes =
                this.normalizeStringArray(dto.notes);
        }
        if (dto.tags !== undefined) {
            updateData.tags =
                this.normalizeStringArray(dto.tags);
        }
        if (dto.intensity !==
            undefined) {
            updateData.intensity =
                dto.intensity;
        }
        if (dto.longevity !==
            undefined) {
            updateData.longevity =
                dto.longevity;
        }
        if (dto.description !==
            undefined) {
            updateData.description =
                this.normalizeOptionalString(dto.description);
        }
        if (dto.imageStoragePath !==
            undefined) {
            updateData.imageStoragePath =
                this.normalizeOptionalString(dto.imageStoragePath);
        }
        if (dto.active !== undefined) {
            updateData.active =
                dto.active;
        }
        if (Object.keys(updateData).length === 0) {
            throw new BadRequestException('No valid fields were provided for update');
        }
        const perfume = await this.prisma.db.orm.public.Perfume
            .where({
            id,
        })
            .update(updateData);
        if (!perfume) {
            throw new NotFoundException('Perfume not found');
        }
        return {
            success: true,
            perfume,
        };
    }
    async activate(id) {
        await this.ensureExists(id);
        const perfume = await this.prisma.db.orm.public.Perfume
            .where({
            id,
        })
            .update({
            active: true,
        });
        if (!perfume) {
            throw new NotFoundException('Perfume not found');
        }
        return {
            success: true,
            perfume,
        };
    }
    async deactivate(id) {
        await this.ensureExists(id);
        const perfume = await this.prisma.db.orm.public.Perfume
            .where({
            id,
        })
            .update({
            active: false,
        });
        if (!perfume) {
            throw new NotFoundException('Perfume not found');
        }
        return {
            success: true,
            perfume,
        };
    }
    async ensureExists(id) {
        const perfume = await this.prisma.db.orm.public.Perfume.first({
            id,
        });
        if (!perfume) {
            throw new NotFoundException('Perfume not found');
        }
        return perfume;
    }
    toDatabasePrice(price) {
        if (!Number.isFinite(price) ||
            price < 0) {
            throw new BadRequestException('Price must be a valid non-negative number');
        }
        const normalized = price.toFixed(2);
        return normalized;
    }
    normalizeRequiredString(value, fieldName) {
        const normalized = value.trim();
        if (!normalized) {
            throw new BadRequestException(`${fieldName} cannot be empty`);
        }
        return normalized;
    }
    normalizeOptionalString(value) {
        if (value === undefined) {
            return null;
        }
        const normalized = value.trim();
        return normalized ||
            null;
    }
    normalizeStringArray(values) {
        return [
            ...new Set(values
                .map((value) => value
                .trim()
                .toLowerCase())
                .filter(Boolean)),
        ];
    }
};
AdminPerfumesService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], AdminPerfumesService);
export { AdminPerfumesService };
//# sourceMappingURL=admin-perfumes.service.js.map