export declare class AdminPerfumesQueryDto {
    search?: string;
    brand?: string;
    fragranceFamily?: string;
    intensity?: 'LIGHT' | 'MEDIUM' | 'STRONG';
    longevity?: 'SHORT' | 'MODERATE' | 'LONG';
    status: 'active' | 'inactive' | 'all';
    page: number;
    limit: number;
}
