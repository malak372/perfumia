var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
let ProfileService = class ProfileService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getProfile(userId) {
        const user = await this.prisma.db.orm.public.User.first({ id: userId });
        if (!user || user.deletedAt)
            throw new NotFoundException('User not found');
        let settings = await this.prisma.db.orm.public.UserSettings.first({ userId });
        if (!settings) {
            settings = await this.prisma.db.orm.public.UserSettings.create({ userId });
        }
        return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
            settings,
        };
    }
    async updateProfile(userId, dto) {
        const updated = await this.prisma.db.orm.public.User.where({ id: userId }).update({
            ...(dto.name !== undefined ? { name: dto.name } : {}),
        });
        if (!updated)
            throw new NotFoundException('User not found');
        return updated;
    }
    async updateSettings(userId, dto) {
        const existing = await this.prisma.db.orm.public.UserSettings.first({ userId });
        if (!existing) {
            return this.prisma.db.orm.public.UserSettings.create({ userId, ...dto });
        }
        return this.prisma.db.orm.public.UserSettings.where({ userId }).update(dto);
    }
};
ProfileService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], ProfileService);
export { ProfileService };
//# sourceMappingURL=profile.service.js.map