/**
 * @file admin-payments-query.dto.ts
 * @description
 * Defines administrative payment filtering,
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

export class AdminPaymentsQueryDto {
    @IsOptional()
    @IsString()
    search?: string;

    @IsOptional()
    @IsIn([
        'STRIPE',
    ])
    provider?: 'STRIPE';

    @IsOptional()
    @IsIn([
        'PENDING',
        'PROCESSING',
        'PAID',
        'FAILED',
        'CANCELLED',
        'REFUNDED',
        'PARTIALLY_REFUNDED',
    ])
    status?:
        | 'PENDING'
        | 'PROCESSING'
        | 'PAID'
        | 'FAILED'
        | 'CANCELLED'
        | 'REFUNDED'
        | 'PARTIALLY_REFUNDED';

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
    orderId?: string;

    @IsOptional()
    @IsString()
    currency?: string;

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