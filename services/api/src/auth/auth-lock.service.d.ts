import { PrismaService } from '../prisma/prisma.service.js';
type LockableUser = {
    id: string;
    failedLoginAttempts: number;
    lockLevel: number;
    lockedUntil: unknown | null;
};
export declare class AuthLockService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    assertNotLocked(user: LockableUser): void;
    recordFailure(user: LockableUser): Promise<{
        locked: boolean;
        failedLoginAttempts: number;
        lockLevel?: undefined;
        lockMinutes?: undefined;
        lockedUntil?: undefined;
    } | {
        locked: boolean;
        lockLevel: number;
        lockMinutes: number;
        lockedUntil: string;
        failedLoginAttempts?: undefined;
    }>;
    reset(userId: string): Promise<void>;
}
export {};
