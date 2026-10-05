/**
 * @file admin-payment-events-query.dto.ts
 * @description
 * Defines administrative payment event
 * filtering and pagination options.
 *
 * @author Eman
 */

import {
    IsBoolean,
    IsInt,
    IsOptional,
    IsString,
    IsUUID,
    Max,
    Min,
} from 'class-validator';

import {
    Transform,
    Type,
} from 'class-transformer';

export class AdminPaymentEventsQueryDto {
    @IsOptional()
    @IsUUID()
    paymentId?: string;

    @IsOptional()
    @IsString()
    eventType?: string;

    @IsOptional()
    @Transform(({ value }) => {
        if (
            value === true ||
            value === 'true'
        ) {
            return true;
        }

        if (
            value === false ||
            value === 'false'
        ) {
            return false;
        }

        return value;
    })
    @IsBoolean()
    processed?: boolean;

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