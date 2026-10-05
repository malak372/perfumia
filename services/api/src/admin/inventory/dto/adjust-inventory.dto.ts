/**
 * @file adjust-inventory.dto.ts
 * @description
 * Defines and validates data required for
 * administrative inventory quantity corrections.
 *
 * @author Eman
 */

import {
    IsInt,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';

import {
    Type,
} from 'class-transformer';

export class AdjustInventoryDto {
    @Type(() => Number)
    @IsInt()
    @Min(0)
    quantity!: number;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    note?: string;
}