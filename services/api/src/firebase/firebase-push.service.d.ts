import { OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
export type FirebasePushPayload = {
    userId: string;
    title: string;
    body: string;
    data?: Record<string, string | null | undefined>;
};
export declare class FirebasePushService implements OnModuleInit {
    private readonly config;
    private readonly prisma;
    private readonly logger;
    private readonly enabled;
    private readonly projectId;
    private messaging;
    constructor(config: ConfigService, prisma: PrismaService);
    onModuleInit(): void;
    sendToUser(payload: FirebasePushPayload): Promise<{
        enabled: boolean;
        attempted: number;
        succeeded: number;
        failed: number;
        skipped?: undefined;
    } | {
        enabled: boolean;
        skipped: string;
        attempted: number;
        succeeded: number;
        failed: number;
    }>;
}
