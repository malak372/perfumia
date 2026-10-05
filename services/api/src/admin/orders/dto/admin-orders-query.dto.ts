/**
 * @file admin-orders-query.dto.ts
 * @description
 * Defines filtering, searching, and pagination options
 * for administrative order retrieval.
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

export class AdminOrdersQueryDto {
    @IsOptional()
    @IsString()
    search?: string;

    @IsOptional()
    @IsIn([
        'CREATED',
        'PENDING_PAYMENT',
        'PAID',
        'QUEUED',
        'PROCESSING',
        'COMPLETED',
        'FAILED',
        'CANCELLED',
    ])
    status?:
        | 'CREATED'
        | 'PENDING_PAYMENT'
        | 'PAID'
        | 'QUEUED'
        | 'PROCESSING'
        | 'COMPLETED'
        | 'FAILED'
        | 'CANCELLED';

    @IsOptional()
    @IsIn([
        'WEB',
        'MOBILE',
        'KIOSK',
    ])
    source?:
        | 'WEB'
        | 'MOBILE'
        | 'KIOSK';

    @IsOptional()
    @IsIn([
        'registered',
        'guest',
        'all',
    ])
    customerType?:
        | 'registered'
        | 'guest'
        | 'all' = 'all';

    @IsOptional()
    @IsUUID()
    userId?: string;

    @IsOptional()
    @IsUUID()
    perfumeId?: string;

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