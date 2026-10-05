import { PrismaService } from '../prisma/prisma.service.js';
export declare class GuestClaimService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    claimByVerifiedEmail(userId: string, email: string): Promise<{
        ordersLinked: number;
        paymentsLinked: number;
        preferencesLinked: number;
        invoicesLinked: number;
    }>;
}
