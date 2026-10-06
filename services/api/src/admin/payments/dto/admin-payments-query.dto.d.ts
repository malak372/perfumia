export declare class AdminPaymentsQueryDto {
    search?: string;
    provider?: 'STRIPE';
    status?: 'PENDING' | 'PROCESSING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED' | 'PARTIALLY_REFUNDED';
    customerType?: 'registered' | 'guest' | 'all';
    userId?: string;
    orderId?: string;
    currency?: string;
    page: number;
    limit: number;
}
