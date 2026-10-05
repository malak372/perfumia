/**
 * @file admin-hardware-job-events-query.dto.ts
 * @description
 * Defines administrative hardware job event
 * filtering and pagination options.
 *
 * @author Eman
 */

import {
    IsIn,
    IsInt,
    IsOptional,
    IsUUID,
    Max,
    Min,
} from 'class-validator';

import {
    Type,
} from 'class-transformer';

export class AdminHardwareJobEventsQueryDto {
    @IsOptional()
    @IsUUID()
    jobId?: string;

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
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit: number = 50;
}