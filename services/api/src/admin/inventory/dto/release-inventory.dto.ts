/**
 * @file release-inventory.dto.ts
 * @description
 * Defines and validates data required to release
 * previously reserved inventory.
 *
 * @author Eman
 */

import {
    IsInt,
    IsOptional,
    IsString,
    IsUUID,
    MaxLength,
    Min,
} from 'class-validator';

import {
    Type,
} from 'class-transformer';

export class ReleaseInventoryDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    quantity!: number;

    @IsOptional()
    @IsUUID()
    orderId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    note?: string;
}