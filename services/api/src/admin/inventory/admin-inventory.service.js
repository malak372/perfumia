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
let AdminInventoryService = class AdminInventoryService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findAll(query) {
        const [bins, perfumes,] = await Promise.all([
            this.prisma.db.orm.public.Bin.all(),
            this.prisma.db.orm.public.Perfume.all(),
        ]);
        const perfumeMap = new Map(perfumes.map((perfume) => [
            perfume.id,
            perfume,
        ]));
        let inventory = bins.map((bin) => ({
            ...bin,
            perfume: bin.perfumeId
                ? perfumeMap.get(bin.perfumeId) ?? null
                : null,
            availableQuantity: Math.max(0, bin.quantity -
                bin.reservedQuantity),
            remainingCapacity: bin.capacity === null
                ? null
                : Math.max(0, bin.capacity -
                    bin.quantity),
        }));
        if (query.status ===
            'in-stock') {
            inventory =
                inventory.filter((item) => item.availableQuantity >
                    0);
        }
        if (query.status ===
            'out-of-stock') {
            inventory =
                inventory.filter((item) => item.availableQuantity ===
                    0);
        }
        if (query.status ===
            'reserved') {
            inventory =
                inventory.filter((item) => item.reservedQuantity >
                    0);
        }
        if (query.status ===
            'full') {
            inventory =
                inventory.filter((item) => item.capacity !== null &&
                    item.quantity >=
                        item.capacity);
        }
        if (query.search) {
            const search = query.search
                .trim()
                .toLowerCase();
            if (search) {
                inventory =
                    inventory.filter((item) => item.code
                        .toLowerCase()
                        .includes(search) ||
                        item.markerValue
                            .toLowerCase()
                            .includes(search) ||
                        item.perfume?.name
                            .toLowerCase()
                            .includes(search) ||
                        item.perfume?.brand
                            .toLowerCase()
                            .includes(search) ||
                        item.perfume?.sku
                            .toLowerCase()
                            .includes(search));
            }
        }
        inventory.sort((a, b) => {
            if (a.row !==
                b.row) {
                return (a.row -
                    b.row);
            }
            return (a.column -
                b.column);
        });
        return this.paginate(inventory, query.page, query.limit, 'inventory');
    }
    async findMovements(query) {
        let movements = await this.prisma.db.orm.public.InventoryMovement.all();
        if (query.type) {
            movements =
                movements.filter((movement) => movement.type ===
                    query.type);
        }
        if (query.binId) {
            movements =
                movements.filter((movement) => movement.binId ===
                    query.binId);
        }
        if (query.perfumeId) {
            movements =
                movements.filter((movement) => movement.perfumeId ===
                    query.perfumeId);
        }
        return this.paginate(movements, query.page, query.limit, 'movements');
    }
    async findBin(binId) {
        const bin = await this.ensureBinExists(binId);
        const [perfume, movements,] = await Promise.all([
            bin.perfumeId
                ? this.prisma.db.orm.public.Perfume.first({
                    id: bin.perfumeId,
                })
                : Promise.resolve(null),
            this.prisma.db.orm.public.InventoryMovement
                .where({
                binId,
            })
                .all(),
        ]);
        return {
            success: true,
            inventory: this.buildInventoryState(bin),
            perfume,
            movements,
        };
    }
    async restock(binId, dto) {
        const bin = await this.ensureAssignedBin(binId);
        const nextQuantity = bin.quantity +
            dto.quantity;
        if (bin.capacity !== null &&
            nextQuantity >
                bin.capacity) {
            throw new ConflictException('Restock quantity exceeds bin capacity');
        }
        const updated = await this.prisma.db.orm.public.Bin
            .where({
            id: binId,
        })
            .update({
            quantity: nextQuantity,
        });
        if (!updated) {
            throw new NotFoundException('Bin not found');
        }
        await this.createMovement(binId, bin.perfumeId, 'RESTOCK', dto.quantity, dto.note, undefined);
        return {
            success: true,
            inventory: this.buildInventoryState(updated),
        };
    }
    async reserve(binId, dto) {
        const bin = await this.ensureAssignedBin(binId);
        const available = bin.quantity -
            bin.reservedQuantity;
        if (dto.quantity >
            available) {
            throw new ConflictException('Insufficient available inventory');
        }
        const updated = await this.prisma.db.orm.public.Bin
            .where({
            id: binId,
        })
            .update({
            reservedQuantity: bin.reservedQuantity +
                dto.quantity,
        });
        if (!updated) {
            throw new NotFoundException('Bin not found');
        }
        await this.createMovement(binId, bin.perfumeId, 'RESERVE', dto.quantity, dto.note, dto.orderId);
        return {
            success: true,
            inventory: this.buildInventoryState(updated),
        };
    }
    async release(binId, dto) {
        const bin = await this.ensureAssignedBin(binId);
        if (dto.quantity >
            bin.reservedQuantity) {
            throw new ConflictException('Release quantity exceeds reserved inventory');
        }
        const updated = await this.prisma.db.orm.public.Bin
            .where({
            id: binId,
        })
            .update({
            reservedQuantity: bin.reservedQuantity -
                dto.quantity,
        });
        if (!updated) {
            throw new NotFoundException('Bin not found');
        }
        await this.createMovement(binId, bin.perfumeId, 'RELEASE', dto.quantity, dto.note, dto.orderId);
        return {
            success: true,
            inventory: this.buildInventoryState(updated),
        };
    }
    async pick(binId, dto) {
        const bin = await this.ensureAssignedBin(binId);
        if (dto.quantity >
            bin.reservedQuantity) {
            throw new ConflictException('Pick quantity exceeds reserved inventory');
        }
        if (dto.quantity >
            bin.quantity) {
            throw new ConflictException('Pick quantity exceeds physical inventory');
        }
        const updated = await this.prisma.db.orm.public.Bin
            .where({
            id: binId,
        })
            .update({
            quantity: bin.quantity -
                dto.quantity,
            reservedQuantity: bin.reservedQuantity -
                dto.quantity,
        });
        if (!updated) {
            throw new NotFoundException('Bin not found');
        }
        await this.createMovement(binId, bin.perfumeId, 'PICK', dto.quantity, dto.note, dto.orderId);
        return {
            success: true,
            inventory: this.buildInventoryState(updated),
        };
    }
    async adjust(binId, dto) {
        const bin = await this.ensureAssignedBin(binId);
        if (dto.quantity <
            bin.reservedQuantity) {
            throw new ConflictException('Adjusted quantity cannot be lower than reserved inventory');
        }
        if (bin.capacity !== null &&
            dto.quantity >
                bin.capacity) {
            throw new ConflictException('Adjusted quantity exceeds bin capacity');
        }
        const difference = dto.quantity -
            bin.quantity;
        if (difference ===
            0) {
            throw new BadRequestException('Inventory quantity is already equal to the requested value');
        }
        const updated = await this.prisma.db.orm.public.Bin
            .where({
            id: binId,
        })
            .update({
            quantity: dto.quantity,
        });
        if (!updated) {
            throw new NotFoundException('Bin not found');
        }
        await this.createMovement(binId, bin.perfumeId, 'ADJUSTMENT', difference, dto.note, undefined);
        return {
            success: true,
            adjustment: {
                previousQuantity: bin.quantity,
                newQuantity: dto.quantity,
                difference,
            },
            inventory: this.buildInventoryState(updated),
        };
    }
    async createMovement(binId, perfumeId, type, quantity, note, orderId) {
        let stockDelta = 0;
        let reservedDelta = 0;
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
            orderId: orderId ??
                null,
            type,
            stockDelta,
            reservedDelta,
            note: this.normalizeOptionalString(note),
        });
    }
    async ensureBinExists(binId) {
        const bin = await this.prisma.db.orm.public.Bin.first({
            id: binId,
        });
        if (!bin) {
            throw new NotFoundException('Bin not found');
        }
        return bin;
    }
    async ensureAssignedBin(binId) {
        const bin = await this.ensureBinExists(binId);
        if (!bin.perfumeId) {
            throw new BadRequestException('The bin must have an assigned perfume before inventory can be modified');
        }
        return bin;
    }
    buildInventoryState(bin) {
        return {
            ...bin,
            availableQuantity: Math.max(0, bin.quantity -
                bin.reservedQuantity),
            remainingCapacity: bin.capacity === null
                ? null
                : Math.max(0, bin.capacity -
                    bin.quantity),
        };
    }
    paginate(records, requestedPage, limit, key) {
        const total = records.length;
        const totalPages = total === 0
            ? 0
            : Math.ceil(total /
                limit);
        const page = totalPages === 0
            ? 1
            : Math.min(requestedPage, totalPages);
        const start = (page - 1) *
            limit;
        return {
            success: true,
            pagination: {
                page,
                limit,
                total,
                totalPages,
                hasNextPage: page <
                    totalPages,
                hasPreviousPage: page >
                    1,
            },
            [key]: records.slice(start, start +
                limit),
        };
    }
    normalizeOptionalString(value) {
        if (value ===
            undefined) {
            return null;
        }
        const normalized = value.trim();
        return (normalized ||
            null);
    }
};
AdminInventoryService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], AdminInventoryService);
export { AdminInventoryService };
//# sourceMappingURL=admin-inventory.service.js.map