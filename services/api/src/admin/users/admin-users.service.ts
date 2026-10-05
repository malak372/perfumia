/**
 * @file admin-users.service.ts
 * @description
 * Provides the business logic for administrative user management
 * in the PERFUMIA system. Supports user retrieval and filtering,
 * profile updates, soft deletion, account restoration, account
 * unlocking, and user-related activity statistics.
 *
 * @author Eman
 */

import {
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import {
    Temporal,
} from 'temporal-polyfill';

import { PrismaService } from '../../prisma/prisma.service.js';

import { AdminUsersQueryDto } from './dto/admin-users-query.dto.js';
import { UpdateAdminUserDto } from './dto/update-admin-user.dto.js';

@Injectable()
export class AdminUsersService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }

    async findAll(
        query: AdminUsersQueryDto,
    ) {
        const users =
            await this.prisma.db.orm.public.User.all();

        let filtered =
            users;

        if (
            query.status !==
            'all'
        ) {
            if (
                query.status ===
                'deleted'
            ) {
                filtered =
                    filtered.filter(
                        (user) =>
                            user.deletedAt !==
                            null,
                    );
            } else {
                filtered =
                    filtered.filter(
                        (user) =>
                            user.deletedAt ===
                            null,
                    );
            }
        }

        if (query.role) {
            filtered =
                filtered.filter(
                    (user) =>
                        user.role ===
                        query.role,
                );
        }

        if (query.search) {
            const search =
                query.search
                    .trim()
                    .toLowerCase();

            filtered =
                filtered.filter(
                    (user) => {
                        return (
                            user.email
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||
                            user.name
                                ?.toLowerCase()
                                .includes(
                                    search,
                                ) ||
                            user.id
                                .toLowerCase()
                                .includes(
                                    search,
                                )
                        );
                    },
                );
        }

        return {
            success: true,

            count:
                filtered.length,

            users:
                filtered.map(
                    (user) =>
                        this.sanitizeUser(
                            user,
                        ),
                ),
        };
    }

    async findOne(
        id: string,
    ) {
        const user =
            await this.prisma.db.orm.public.User.first({
                id,
            });

        if (!user) {
            throw new NotFoundException(
                'User not found',
            );
        }

        const [
            orders,
            payments,
            supportTickets,
            contactMessages,
            notifications,
        ] = await Promise.all([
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

            user:
                this.sanitizeUser(
                    user,
                ),

            statistics: {
                orders:
                    orders.length,

                payments:
                    payments.length,

                supportTickets:
                    supportTickets.length,

                contactMessages:
                    contactMessages.length,

                notifications:
                    notifications.length,
            },

            orders,

            payments,

            supportTickets,

            contactMessages,
        };
    }

    async update(
        id: string,
        dto: UpdateAdminUserDto,
    ) {
        await this.ensureExists(
            id,
        );

        const updateData: {
            name?: string;
            role?: 'USER' | 'ADMIN';
        } = {};

        if (
            dto.name !==
            undefined
        ) {
            updateData.name =
                dto.name.trim();
        }

        if (
            dto.role !==
            undefined
        ) {
            updateData.role =
                dto.role;
        }

        const user =
            await this.prisma.db.orm.public.User
                .where({
                    id,
                })
                .update(
                    updateData,
                );

        // Prisma ORM update can return null.
        // Narrow the type before using the returned record.
        if (!user) {
            throw new NotFoundException(
                'User not found',
            );
        }

        return {
            success: true,

            message:
                'User updated successfully',

            user:
                this.sanitizeUser(
                    user,
                ),
        };
    }

    async softDelete(
        id: string,
    ) {
        await this.ensureExists(
            id,
        );

        const now =
            Temporal.Now.instant();

        const user =
            await this.prisma.db.orm.public.User
                .where({
                    id,
                })
                .update({
                    deletedAt:
                        now,
                });

        // Prisma ORM update can return null.
        if (!user) {
            throw new NotFoundException(
                'User not found',
            );
        }

        return {
            success: true,

            message:
                'User deleted successfully',

            user:
                this.sanitizeUser(
                    user,
                ),
        };
    }

    async restore(
        id: string,
    ) {
        await this.ensureExists(
            id,
        );

        const user =
            await this.prisma.db.orm.public.User
                .where({
                    id,
                })
                .update({
                    deletedAt:
                        null,
                });

        // Prisma ORM update can return null.
        if (!user) {
            throw new NotFoundException(
                'User not found',
            );
        }

        return {
            success: true,

            message:
                'User restored successfully',

            user:
                this.sanitizeUser(
                    user,
                ),
        };
    }

    async unlock(
        id: string,
    ) {
        await this.ensureExists(
            id,
        );

        const user =
            await this.prisma.db.orm.public.User
                .where({
                    id,
                })
                .update({
                    failedLoginAttempts:
                        0,

                    lockLevel:
                        0,

                    lockedUntil:
                        null,

                    lastFailedLoginAt:
                        null,
                });

        // Prisma ORM update can return null.
        if (!user) {
            throw new NotFoundException(
                'User not found',
            );
        }

        return {
            success: true,

            message:
                'User account unlocked successfully',

            user:
                this.sanitizeUser(
                    user,
                ),
        };
    }

    private async ensureExists(
        id: string,
    ) {
        const user =
            await this.prisma.db.orm.public.User.first({
                id,
            });

        if (!user) {
            throw new NotFoundException(
                'User not found',
            );
        }

        return user;
    }

    private sanitizeUser<
        T extends {
            id: string;
            email: string;
            name: string | null;
            role: string;
            deletedAt: unknown | null;
            failedLoginAttempts: number;
            lockLevel: number;
            lockedUntil: unknown | null;
            lastFailedLoginAt: unknown | null;
            createdAt: unknown;
            updatedAt: unknown;
        },
    >(
        user: T,
    ) {
        return {
            id:
                user.id,

            email:
                user.email,

            name:
                user.name,

            role:
                user.role,

            deletedAt:
                user.deletedAt,

            security: {
                failedLoginAttempts:
                    user.failedLoginAttempts,

                lockLevel:
                    user.lockLevel,

                lockedUntil:
                    user.lockedUntil,

                lastFailedLoginAt:
                    user.lastFailedLoginAt,
            },

            createdAt:
                user.createdAt,

            updatedAt:
                user.updatedAt,
        };
    }
}