import { PrismaService } from '../../prisma/prisma.service.js';
import { AdminUsersQueryDto } from './dto/admin-users-query.dto.js';
import { UpdateAdminUserDto } from './dto/update-admin-user.dto.js';
export declare class AdminUsersService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    findAll(query: AdminUsersQueryDto): Promise<{
        success: boolean;
        count: number;
        users: {
            id: string;
            email: string;
            name: string | null;
            role: string;
            deletedAt: unknown;
            security: {
                failedLoginAttempts: number;
                lockLevel: number;
                lockedUntil: unknown;
                lastFailedLoginAt: unknown;
            };
            createdAt: unknown;
            updatedAt: unknown;
        }[];
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        user: {
            id: string;
            email: string;
            name: string | null;
            role: string;
            deletedAt: unknown;
            security: {
                failedLoginAttempts: number;
                lockLevel: number;
                lockedUntil: unknown;
                lastFailedLoginAt: unknown;
            };
            createdAt: unknown;
            updatedAt: unknown;
        };
        statistics: {
            orders: number;
            payments: number;
            supportTickets: number;
            contactMessages: number;
            notifications: number;
        };
        orders: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Order", "public">[];
        payments: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Payment", "public">[];
        supportTickets: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "SupportTicket", "public">[];
        contactMessages: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "ContactMessage", "public">[];
    }>;
    update(id: string, dto: UpdateAdminUserDto): Promise<{
        success: boolean;
        message: string;
        user: {
            id: string;
            email: string;
            name: string | null;
            role: string;
            deletedAt: unknown;
            security: {
                failedLoginAttempts: number;
                lockLevel: number;
                lockedUntil: unknown;
                lastFailedLoginAt: unknown;
            };
            createdAt: unknown;
            updatedAt: unknown;
        };
    }>;
    softDelete(id: string): Promise<{
        success: boolean;
        message: string;
        user: {
            id: string;
            email: string;
            name: string | null;
            role: string;
            deletedAt: unknown;
            security: {
                failedLoginAttempts: number;
                lockLevel: number;
                lockedUntil: unknown;
                lastFailedLoginAt: unknown;
            };
            createdAt: unknown;
            updatedAt: unknown;
        };
    }>;
    restore(id: string): Promise<{
        success: boolean;
        message: string;
        user: {
            id: string;
            email: string;
            name: string | null;
            role: string;
            deletedAt: unknown;
            security: {
                failedLoginAttempts: number;
                lockLevel: number;
                lockedUntil: unknown;
                lastFailedLoginAt: unknown;
            };
            createdAt: unknown;
            updatedAt: unknown;
        };
    }>;
    unlock(id: string): Promise<{
        success: boolean;
        message: string;
        user: {
            id: string;
            email: string;
            name: string | null;
            role: string;
            deletedAt: unknown;
            security: {
                failedLoginAttempts: number;
                lockLevel: number;
                lockedUntil: unknown;
                lastFailedLoginAt: unknown;
            };
            createdAt: unknown;
            updatedAt: unknown;
        };
    }>;
    private ensureExists;
    private sanitizeUser;
}
