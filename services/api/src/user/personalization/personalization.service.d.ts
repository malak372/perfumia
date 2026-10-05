import { Temporal } from 'temporal-polyfill';
import { ConfigService } from '@nestjs/config';
import { db } from '../../prisma/db.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';
import { GuestAccessService } from '../guest/guest-access.service.js';
type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type GiftMessageType = 'NONE' | 'TEXT' | 'VOICE';
export declare class PersonalizationService {
    private readonly prisma;
    private readonly config;
    private readonly storage;
    private readonly guestAccess;
    constructor(prisma: PrismaService, config: ConfigService, storage: StorageService, guestAccess: GuestAccessService);
    createForOrderInTransaction(tx: DbTransaction, input: {
        orderId: string;
        type: GiftMessageType;
        messageText?: string | null;
    }): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "GiftMessage", "public"> | null>;
    uploadVoiceForOrder(user: any | null, orderId: string, guestToken: string | undefined, file: {
        originalname?: string;
        mimetype?: string;
        size?: number;
        buffer?: Buffer;
    } | undefined): Promise<{
        orderId: string;
        type: any;
        voiceReady: boolean;
        uploadedAt: Temporal.Instant;
    }>;
    associateScannedQrInTransaction(tx: DbTransaction, input: {
        orderId: string;
        qrValue: string;
    }): Promise<{
        giftMessage: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "GiftMessage", "public">;
        qrToken: string;
        qrUrl: string;
        idempotent: boolean;
    }>;
    getPublicGift(qrToken: string): Promise<{
        recipientName: string | null;
        type: "NONE" | "TEXT" | "VOICE";
        messageText: string | null;
        audioUrl: string | null;
        brand: string;
    }>;
    private extractQrToken;
    private buildGiftUrl;
    private publicGiftBaseUrl;
    private voiceExtension;
}
export {};
