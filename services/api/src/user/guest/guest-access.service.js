var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { Temporal } from 'temporal-polyfill';
import { Injectable, UnauthorizedException, } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';
const GUEST_TOKEN_TTL_HOURS = 24;
let GuestAccessService = class GuestAccessService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    createCredentials() {
        const token = randomBytes(32).toString('base64url');
        return {
            token,
            hash: this.hash(token),
            expiresAt: Temporal.Now.instant().add({
                hours: GUEST_TOKEN_TTL_HOURS,
            }),
        };
    }
    async assertPreferenceToken(preferenceId, token) {
        if (!token) {
            throw new UnauthorizedException('Guest access token is required');
        }
        const preference = await this.prisma.db.orm.public.GiftPreference.first({
            id: preferenceId,
        });
        if (!preference ||
            !preference.guestTokenHash ||
            !preference.guestTokenExpiresAt) {
            throw new UnauthorizedException('Invalid guest access token');
        }
        if (Temporal.Instant.compare(preference.guestTokenExpiresAt, Temporal.Now.instant()) <= 0) {
            throw new UnauthorizedException('Guest access token has expired');
        }
        const actual = Buffer.from(this.hash(token), 'hex');
        const expected = Buffer.from(preference.guestTokenHash, 'hex');
        if (actual.length !== expected.length ||
            !timingSafeEqual(actual, expected)) {
            throw new UnauthorizedException('Invalid guest access token');
        }
        return preference;
    }
    hash(token) {
        return createHash('sha256')
            .update(token)
            .digest('hex');
    }
};
GuestAccessService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], GuestAccessService);
export { GuestAccessService };
//# sourceMappingURL=guest-access.service.js.map