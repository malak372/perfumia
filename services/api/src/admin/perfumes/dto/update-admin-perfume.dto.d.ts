export declare class UpdateAdminPerfumeDto {
    sku?: string;
    name?: string;
    brand?: string;
    price?: number;
    fragranceFamily?: string;
    notes?: string[];
    tags?: string[];
    intensity?: 'LIGHT' | 'MEDIUM' | 'STRONG';
    longevity?: 'SHORT' | 'MODERATE' | 'LONG';
    description?: string;
    imageStoragePath?: string;
    active?: boolean;
}
