export declare class AdminContactMessagesQueryDto {
    search?: string;
    status?: 'NEW' | 'READ' | 'REPLIED' | 'CLOSED';
    customerType?: 'registered' | 'guest' | 'all';
    userId?: string;
    page: number;
    limit: number;
}
