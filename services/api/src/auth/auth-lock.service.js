var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Injectable, BadRequestException, } from '@nestjs/common';
import { Temporal, } from 'temporal-polyfill';
import { PrismaService } from '../prisma/prisma.service.js';
const FAILED_ATTEMPTS_BEFORE_LOCK = 5;
const LOCK_MINUTES = [
    1,
    5,
    15,
    30,
    60,
];
let AuthLockService = class AuthLockService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    assertNotLocked(user) {
        if (!user.lockedUntil) {
            return;
        }
        const lockedUntil = Temporal.Instant.from(String(user.lockedUntil));
        const now = Temporal.Now.instant();
        const stillLocked = Temporal.Instant.compare(lockedUntil, now) > 0;
        if (!stillLocked) {
            return;
        }
        throw new BadRequestException(`Account temporarily locked until ${lockedUntil.toString()}`);
    }
    async recordFailure(user) {
        const now = Temporal.Now.instant();
        const nextFailedAttempts = user.failedLoginAttempts + 1;
        if (nextFailedAttempts <
            FAILED_ATTEMPTS_BEFORE_LOCK) {
            await this.prisma.db.orm.public.User
                .where({
                id: user.id,
            })
                .update({
                failedLoginAttempts: nextFailedAttempts,
                lastFailedLoginAt: now,
                lockedUntil: null,
            });
            return {
                locked: false,
                failedLoginAttempts: nextFailedAttempts,
            };
        }
        const nextLevel = Math.min(user.lockLevel + 1, LOCK_MINUTES.length);
        const minutes = LOCK_MINUTES[nextLevel - 1];
        const lockedUntil = now.add({
            minutes,
        });
        await this.prisma.db.orm.public.User
            .where({
            id: user.id,
        })
            .update({
            failedLoginAttempts: 0,
            lockLevel: nextLevel,
            lockedUntil,
            lastFailedLoginAt: now,
        });
        return {
            locked: true,
            lockLevel: nextLevel,
            lockMinutes: minutes,
            lockedUntil: lockedUntil.toString(),
        };
    }
    async reset(userId) {
        await this.prisma.db.orm.public.User
            .where({
            id: userId,
        })
            .update({
            failedLoginAttempts: 0,
            lockLevel: 0,
            lockedUntil: null,
            lastFailedLoginAt: null,
        });
    }
};
AuthLockService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], AuthLockService);
export { AuthLockService };
//# sourceMappingURL=auth-lock.service.js.map