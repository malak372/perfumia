export declare class AdminHardwareJobsQueryDto {
    search?: string;
    status?: 'WAITING' | 'VERIFYING' | 'PICKING' | 'PLACING' | 'CLOSING' | 'PRINTING' | 'WAXING' | 'DONE' | 'ERROR' | 'CANCELLED';
    orderId?: string;
    targetBinId?: string;
    page: number;
    limit: number;
}
