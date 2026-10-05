/**
 * @file admin-hardware-jobs-query.dto.ts
 * @description
 * Defines administrative hardware job filtering,
 * searching, and pagination options.
 *
 * @author Eman
 */

import {
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    IsUUID,
    Max,
    Min,
} from 'class-validator';

import {
    Type,
} from 'class-transformer';

export class AdminHardwareJobsQueryDto {
    @IsOptional()
    @IsString()
    search?: string;

    @IsOptional()
    @IsIn([
        'WAITING',
        'VERIFYING',
        'PICKING',
        'PLACING',
        'CLOSING',
        'PRINTING',
        'WAXING',
        'DONE',
        'ERROR',
        'CANCELLED',
    ])
    status?:
        | 'WAITING'
        | 'VERIFYING'
        | 'PICKING'
        | 'PLACING'
        | 'CLOSING'
        | 'PRINTING'
        | 'WAXING'
        | 'DONE'
        | 'ERROR'
        | 'CANCELLED';

    @IsOptional()
    @IsUUID()
    orderId?: string;

    @IsOptional()
    @IsUUID()
    targetBinId?: string;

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