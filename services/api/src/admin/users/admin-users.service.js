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
import { Temporal, } from 'temporal-polyfill';
import { PrismaService } from '../../prisma/prisma.service.js';
let AdminUsersService = class AdminUsersService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findAll(query) {
        const users = await this.prisma.db.orm.public.User.all();
        let filtered = users;
        if (query.status !==
            'all') {
            if (query.status ===
                'deleted') {
                filtered =
                    filtered.filter((user) => user.deletedAt !==
                        null);
            }
            else {
                filtered =
                    filtered.filter((user) => user.deletedAt ===
                        null);
            }
        }
        if (query.role) {
            filtered =
                filtered.filter((user) => user.role ===
                    query.role);
        }
        if (query.search) {
            const search = query.search
                .trim()
                .toLowerCase();
            filtered =
                filtered.filter((user) => {
                    return (user.email
                        .toLowerCase()
                        .includes(search) ||
                        user.name
                            ?.toLowerCase()
                            .includes(search) ||
                        user.id
                            .toLowerCase()
                            .includes(search));
                });
        }
        return {
            success: true,
            count: filtered.length,
            users: filtered.map((user) => this.sanitizeUser(user)),
        };
    }
    async findOne(id) {
        const user = await this.prisma.db.orm.public.User.first({
            id,
        });
        if (!user) {
            throw new NotFoundException('User not found');
        }
        const [orders, payments, supportTickets, contactMessages, notifications,] = await Promise.all([
            this.prisma.db.orm.public.Order
                .where({
                userId: id,
            })
                .all(),
            this.prisma.db.orm.public.Payment
                .where({
                userId: id,
            })
                .all(),
            this.prisma.db.orm.public.SupportTicket
                .where({
                userId: id,
            })
                .all(),
            this.prisma.db.orm.public.ContactMessage
                .where({
                userId: id,
            })
                .all(),
            this.prisma.db.orm.public.Notification
                .where({
                userId: id,
            })
                .all(),
        ]);
        return {
            success: true,
            user: this.sanitizeUser(user),
            statistics: {
                orders: orders.length,
                payments: payments.length,
                supportTickets: supportTickets.length,
                contactMessages: contactMessages.length,
                notifications: notifications.length,
            },
            orders,
            payments,
            supportTickets,
            contactMessages,
        };
    }
    async update(id, dto) {
        await this.ensureExists(id);
        const updateData = {};
        if (dto.name !==
            undefined) {
            updateData.name =
                dto.name.trim();
        }
        if (dto.role !==
            undefined) {
            updateData.role =
                dto.role;
        }
        const user = await this.prisma.db.orm.public.User
            .where({
            id,
        })
            .update(updateData);
        if (!user) {
            throw new NotFoundException('User not found');
        }
        return {
            success: true,
            message: 'User updated successfully',
            user: this.sanitizeUser(user),
        };
    }
    async softDelete(id) {
        await this.ensureExists(id);
        const now = Temporal.Now.instant();
        const user = await this.prisma.db.orm.public.User
            .where({
            id,
        })
            .update({
            deletedAt: now,
        });
        if (!user) {
            throw new NotFoundException('User not found');
        }
        return {
            success: true,
            message: 'User deleted successfully',
            user: this.sanitizeUser(user),
        };
    }
    async restore(id) {
        await this.ensureExists(id);
        const user = await this.prisma.db.orm.public.User
            .where({
            id,
        })
            .update({
            deletedAt: null,
        });
        if (!user) {
            throw new NotFoundException('User not found');
        }
        return {
            success: true,
            message: 'User restored successfully',
            user: this.sanitizeUser(user),
        };
    }
    async unlock(id) {
        await this.ensureExists(id);
        const user = await this.prisma.db.orm.public.User
            .where({
            id,
        })
            .update({
            failedLoginAttempts: 0,
            lockLevel: 0,
            lockedUntil: null,
            lastFailedLoginAt: null,
        });
        if (!user) {
            throw new NotFoundException('User not found');
        }
        return {
            success: true,
            message: 'User account unlocked successfully',
            user: this.sanitizeUser(user),
        };
    }
    async ensureExists(id) {
        const user = await this.prisma.db.orm.public.User.first({
            id,
        });
        if (!user) {
            throw new NotFoundException('User not found');
        }
        return user;
    }
    sanitizeUser(user) {
        return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            deletedAt: user.deletedAt,
            security: {
                failedLoginAttempts: user.failedLoginAttempts,
                lockLevel: user.lockLevel,
                lockedUntil: user.lockedUntil,
                lastFailedLoginAt: user.lastFailedLoginAt,
            },
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
        };
    }
};
AdminUsersService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], AdminUsersService);
export { AdminUsersService };
//# sourceMappingURL=admin-users.service.js.map