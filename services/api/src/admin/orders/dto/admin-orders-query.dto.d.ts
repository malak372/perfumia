export declare class AdminOrdersQueryDto {
    search?: string;
    status?: 'CREATED' | 'PENDING_PAYMENT' | 'PAID' | 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
    source?: 'WEB' | 'MOBILE' | 'KIOSK';
    customerType?: 'registered' | 'guest' | 'all';
    userId?: string;
    perfumeId?: string;
    page: number;
    limit: number;
}
