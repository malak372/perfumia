/**
 * @file admin-perfumes-query.dto.ts
 * @description
 * Defines and validates the query parameters used by administrators
 * to search, filter, and paginate perfumes in the PERFUMIA system.
 *
 * @author Eman
 */

import {
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Max,
    Min,
} from 'class-validator';

import {
    Type,
} from 'class-transformer';

/**
 * Data Transfer Object used for administrative perfume queries.
 *
 * Supports filtering by search value, brand, fragrance family,
 * intensity, longevity, and availability status, with pagination
 * controls for efficient result retrieval.
 */
export class AdminPerfumesQueryDto {
    /**
     * Optional text value used to search for perfumes.
     */
    @IsOptional()
    @IsString()
    search?: string;

    /**
     * Optional brand filter.
     */
    @IsOptional()
    @IsString()
    brand?: string;

    /**
     * Optional fragrance family filter.
     */
    @IsOptional()
    @IsString()
    fragranceFamily?: string;

    /**
     * Optional fragrance intensity filter.
     */
    @IsOptional()
    @IsIn([
        'LIGHT',
        'MEDIUM',
        'STRONG',
    ])
    intensity?:
        | 'LIGHT'
        | 'MEDIUM'
        | 'STRONG';

    /**
     * Optional fragrance longevity filter.
     */
    @IsOptional()
    @IsIn([
        'SHORT',
        'MODERATE',
        'LONG',
    ])
    longevity?:
        | 'SHORT'
        | 'MODERATE'
        | 'LONG';

    /**
     * Controls filtering based on the perfume's availability status.
     *
     * - active: Returns active perfumes only.
     * - inactive: Returns inactive perfumes only.
     * - all: Returns perfumes regardless of their status.
     *
     * Defaults to all.
     */
    @IsOptional()
    @IsIn([
        'active',
        'inactive',
        'all',
    ])
    status:
        | 'active'
        | 'inactive'
        | 'all' = 'all';

    /**
     * Page number used for paginated results.
     * Defaults to the first page.
     */
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page = 1;

    /**
     * Maximum number of perfume records returned per page.
     *
     * The value must be between 1 and 100
     * and defaults to 20 records.
     */
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit = 20;
}