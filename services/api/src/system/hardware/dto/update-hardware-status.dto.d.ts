declare const ALLOWED_STATUSES: readonly ["PICKING", "PLACING", "CLOSING", "CONVEYING", "QR_SCANNING", "DONE"];
export declare class UpdateHardwareStatusDto {
    status: typeof ALLOWED_STATUSES[number];
    message?: string;
    details?: Record<string, unknown>;
}
export {};
