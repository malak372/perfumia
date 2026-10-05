import { ReportHardwareErrorDto } from './dto/report-hardware-error.dto.js';
import { ScanBoxQrDto } from './dto/scan-box-qr.dto.js';
import { UpdateHardwareStatusDto } from './dto/update-hardware-status.dto.js';
import { HardwareService } from './hardware.service.js';
export declare class HardwareController {
    private readonly service;
    constructor(service: HardwareService);
    next(): Promise<{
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
    get(id: string): Promise<{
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
    updateStatus(id: string, dto: UpdateHardwareStatusDto): Promise<{
        id: string;
        status: "WAITING" | "PICKING" | "PLACING" | "CLOSING" | "CONVEYING" | "QR_SCANNING" | "WAXING" | "DONE" | "ERROR" | "CANCELLED";
        orderStatus: "CANCELLED" | "CREATED" | "PENDING_PAYMENT" | "PAID" | "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED" | null;
        idempotent: boolean;
    }>;
    associateBoxQr(id: string, dto: ScanBoxQrDto): Promise<{
        id: string;
        status: "WAITING" | "PICKING" | "PLACING" | "CLOSING" | "CONVEYING" | "QR_SCANNING" | "WAXING" | "DONE" | "ERROR" | "CANCELLED";
        orderStatus: "CANCELLED" | "CREATED" | "PENDING_PAYMENT" | "PAID" | "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
        qrAssociated: boolean;
        qrUrl: string;
        idempotent: boolean;
    }>;
    reportError(id: string, dto: ReportHardwareErrorDto): Promise<{
        id: string;
        status: "WAITING" | "PICKING" | "PLACING" | "CLOSING" | "CONVEYING" | "QR_SCANNING" | "WAXING" | "DONE" | "ERROR" | "CANCELLED";
        retryCount: number;
        errorCode: string | null;
        errorMessage: string | null;
        idempotent: boolean;
    }>;
    retry(id: string): Promise<{
        id: string;
        status: "WAITING" | "PICKING" | "PLACING" | "CLOSING" | "CONVEYING" | "QR_SCANNING" | "WAXING" | "DONE" | "ERROR" | "CANCELLED";
        retryCount: number;
    }>;
}
