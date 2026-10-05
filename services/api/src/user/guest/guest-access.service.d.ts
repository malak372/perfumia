import { Temporal } from 'temporal-polyfill';
import { PrismaService } from '../../prisma/prisma.service.js';
export declare class GuestAccessService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    createCredentials(): {
        token: string;
        hash: string;
        expiresAt: Temporal.Instant;
    };
    assertPreferenceToken(preferenceId: string, token?: string): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "GiftPreference", "public">>;
    private hash;
}
