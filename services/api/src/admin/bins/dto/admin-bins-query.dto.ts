/**
 * @file admin-bins-query.dto.ts
 * @description
 * Defines filtering, searching, and pagination options
 * for administrative bin retrieval.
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

export class AdminBinsQueryDto {
    @IsOptional()
    @IsString()
    search?: string;

    @IsOptional()
    @IsIn([
        'ARUCO',
        'QR',
    ])
    markerType?: 'ARUCO' | 'QR';

    @IsOptional()
    @IsIn([
        'assigned',
        'unassigned',
        'all',
    ])
    assignment?: 'assigned' | 'unassigned' | 'all' = 'all';

    @IsOptional()
    @IsIn([
        'available',
        'full',
        'empty',
        'all',
    ])
    stock?: 'available' | 'full' | 'empty' | 'all' = 'all';

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    row?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    column?: number;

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