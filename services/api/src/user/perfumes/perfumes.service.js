var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, NotFoundException, } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';
let PerfumesService = class PerfumesService {
    prisma;
    storage;
    constructor(prisma, storage) {
        this.prisma = prisma;
        this.storage = storage;
    }
    withImage(perfume) {
        return {
            ...perfume,
            imageUrl: perfume.imageStoragePath
                ? this.storage.getPublicUrl('perfume-images', perfume.imageStoragePath).publicUrl
                : null,
        };
    }
    async list() {
        const [perfumes, bins] = await Promise.all([
            this.prisma.db.orm.public.Perfume
                .where({ active: true })
                .all(),
            this.prisma.db.orm.public.Bin.all(),
        ]);
        const stockByPerfume = new Map();
        for (const bin of bins) {
            if (!bin.perfumeId) {
                continue;
            }
            const available = Math.max(0, bin.quantity - bin.reservedQuantity);
            stockByPerfume.set(bin.perfumeId, (stockByPerfume.get(bin.perfumeId) ?? 0) +
                available);
        }
        return perfumes
            .map((perfume) => {
            const stock = stockByPerfume.get(perfume.id) ?? 0;
            return {
                ...this.withImage(perfume),
                availableStock: stock,
                inStock: stock > 0,
            };
        })
            .filter((item) => item.inStock);
    }
    async getById(id) {
        const perfume = await this.prisma.db.orm.public.Perfume.first({
            id,
            active: true,
        });
        if (!perfume) {
            throw new NotFoundException('Perfume not found');
        }
        const bins = await this.prisma.db.orm.public.Bin
            .where({ perfumeId: id })
            .all();
        const availableStock = bins.reduce((sum, bin) => sum +
            Math.max(0, bin.quantity - bin.reservedQuantity), 0);
        return {
            ...this.withImage(perfume),
            availableStock,
            inStock: availableStock > 0,
        };
    }
};
PerfumesService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        StorageService])
], PerfumesService);
export { PerfumesService };
//# sourceMappingURL=perfumes.service.js.map