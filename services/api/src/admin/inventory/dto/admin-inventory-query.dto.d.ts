export declare class AdminInventoryQueryDto {
    search?: string;
    status?: 'in-stock' | 'out-of-stock' | 'reserved' | 'full' | 'all';
    page: number;
    limit: number;
}
