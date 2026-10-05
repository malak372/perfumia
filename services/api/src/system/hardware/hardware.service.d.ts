import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RealtimeGateway } from '../../realtime/realtime.gateway.js';
import { NotificationsService } from '../../user/notifications/notifications.service.js';
import { PersonalizationService } from '../../user/personalization/personalization.service.js';
import { ReportHardwareErrorDto } from './dto/report-hardware-error.dto.js';
import { ScanBoxQrDto } from './dto/scan-box-qr.dto.js';
import { UpdateHardwareStatusDto } from './dto/update-hardware-status.dto.js';
export declare class HardwareService {
    private readonly prisma;
    private readonly config;
    private readonly notifications;
    private readonly realtime;
    private readonly personalization;
    constructor(prisma: PrismaService, config: ConfigService, notifications: NotificationsService, realtime: RealtimeGateway, personalization: PersonalizationService);
    claimNextJob(): Promise<{
        job: {
            id: string;
            status: "WAITING" | "PICKING" | "PLACING" | "CLOSING" | "CONVEYING" | "QR_SCANNING" | "WAXING" | "DONE" | "ERROR" | "CANCELLED";
            retryCount: number;
            startedAt: any;
            targetLocation: {
                id: string;
                code: string;
                row: number;
                column: number;
            };
        };
        order: {
            id: string;
            orderNumber: string;
            status: "CANCELLED" | "CREATED" | "PENDING_PAYMENT" | "PAID" | "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
            perfume: {
                id: string;
                sku: string;
                name: string;
                brand: string;
            };
        };
        personalization: {
            type: "NONE" | "TEXT" | "VOICE";
            textReady: boolean;
            voiceReady: boolean;
            requiresPreprintedBoxQrScan: boolean;
            qrAssociated: boolean;
        };
    } | {
        job: null;
    }>;
    getJobPayload(jobId: string): Promise<{
        job: {
            id: string;
            status: "WAITING" | "PICKING" | "PLACING" | "CLOSING" | "CONVEYING" | "QR_SCANNING" | "WAXING" | "DONE" | "ERROR" | "CANCELLED";
            retryCount: number;
            startedAt: any;
            targetLocation: {
                id: string;
                code: string;
                row: number;
                column: number;
            };
        };
        order: {
            id: string;
            orderNumber: string;
            status: "CANCELLED" | "CREATED" | "PENDING_PAYMENT" | "PAID" | "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
            perfume: {
                id: string;
                sku: string;
                name: string;
                brand: string;
            };
        };
        personalization: {
            type: "NONE" | "TEXT" | "VOICE";
            textReady: boolean;
            voiceReady: boolean;
            requiresPreprintedBoxQrScan: boolean;
            qrAssociated: boolean;
        };
    }>;
    updateStatus(jobId: string, dto: UpdateHardwareStatusDto): Promise<{
        id: string;
        status: "WAITING" | "PICKING" | "PLACING" | "CLOSING" | "CONVEYING" | "QR_SCANNING" | "WAXING" | "DONE" | "ERROR" | "CANCELLED";
        orderStatus: "CANCELLED" | "CREATED" | "PENDING_PAYMENT" | "PAID" | "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED" | null;
        idempotent: boolean;
    }>;
    associateBoxQr(jobId: string, dto: ScanBoxQrDto): Promise<{
        id: string;
        status: "WAITING" | "PICKING" | "PLACING" | "CLOSING" | "CONVEYING" | "QR_SCANNING" | "WAXING" | "DONE" | "ERROR" | "CANCELLED";
        orderStatus: "CANCELLED" | "CREATED" | "PENDING_PAYMENT" | "PAID" | "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
        qrAssociated: boolean;
        qrUrl: string;
        idempotent: boolean;
    }>;
    reportError(jobId: string, dto: ReportHardwareErrorDto): Promise<{
        id: string;
        status: "WAITING" | "PICKING" | "PLACING" | "CLOSING" | "CONVEYING" | "QR_SCANNING" | "WAXING" | "DONE" | "ERROR" | "CANCELLED";
        retryCount: number;
        errorCode: string | null;
        errorMessage: string | null;
        idempotent: boolean;
    }>;
    retry(jobId: string): Promise<{
        id: string;
        status: "WAITING" | "PICKING" | "PLACING" | "CLOSING" | "CONVEYING" | "QR_SCANNING" | "WAXING" | "DONE" | "ERROR" | "CANCELLED";
        retryCount: number;
    }>;
    private consumeReservedPerfume;
    private emitStatuses;
    private maxRetries;
}
