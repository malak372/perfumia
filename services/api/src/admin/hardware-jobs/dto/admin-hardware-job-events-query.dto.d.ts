export declare class AdminHardwareJobEventsQueryDto {
    jobId?: string;
    status?: 'WAITING' | 'VERIFYING' | 'PICKING' | 'PLACING' | 'CLOSING' | 'PRINTING' | 'WAXING' | 'DONE' | 'ERROR' | 'CANCELLED';
    page: number;
    limit: number;
}
