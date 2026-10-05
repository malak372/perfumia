/**
 * @file pick-inventory.dto.ts
 * @description
 * Defines and validates data required when reserved
 * inventory is physically picked from a storage bin.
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

export class PickInventoryDto {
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