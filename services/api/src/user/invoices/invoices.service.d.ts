import { db } from '../../prisma/db.js';
import { PrismaService } from '../../prisma/prisma.service.js';
type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export declare class InvoicesService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    list(userId: string): Promise<any[]>;
    get(userId: string, invoiceId: string): Promise<any>;
    ensureForPaidPaymentInTransaction(tx: DbTransaction, payment: {
        id: string;
        userId: string | null;
        orderId: string;
        amount: unknown;
        currency: string;
    }, order: {
        id: string;
        contactEmail: string | null;
    }): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "Invoice", "public">>;
    private invoiceNumber;
    private format;
}
export {};
