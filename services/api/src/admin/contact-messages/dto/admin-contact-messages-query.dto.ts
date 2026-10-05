/**
 * @file admin-contact-messages-query.dto.ts
 * @description
 * Defines administrative contact message filtering,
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

export class AdminContactMessagesQueryDto {
    @IsOptional()
    @IsString()
    search?: string;

    @IsOptional()
    @IsIn([
        'NEW',
        'READ',
        'REPLIED',
        'CLOSED',
    ])
    status?:
        | 'NEW'
        | 'READ'
        | 'REPLIED'
        | 'CLOSED';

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