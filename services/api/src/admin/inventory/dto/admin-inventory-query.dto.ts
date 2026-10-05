/**
 * @file admin-inventory-query.dto.ts
 * @description
 * Defines filtering, searching, and pagination options
 * for administrative inventory retrieval.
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

export class AdminInventoryQueryDto {
    @IsOptional()
    @IsString()
    search?: string;

    @IsOptional()
    @IsIn([
        'in-stock',
        'out-of-stock',
        'reserved',
        'full',
        'all',
    ])
    status?:
        | 'in-stock'
        | 'out-of-stock'
        | 'reserved'
        | 'full'
        | 'all' = 'all';

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit: number = 20;
}