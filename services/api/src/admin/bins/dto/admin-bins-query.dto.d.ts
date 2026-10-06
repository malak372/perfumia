export declare class AdminBinsQueryDto {
    search?: string;
    markerType?: 'ARUCO' | 'QR';
    assignment?: 'assigned' | 'unassigned' | 'all';
    stock?: 'available' | 'full' | 'empty' | 'all';
    row?: number;
    column?: number;
    page: number;
    limit: number;
}
