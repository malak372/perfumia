/**
 * @file restock-inventory.dto.ts
 * @description
 * Defines and validates data required for
 * administrative inventory restocking.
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

export class RestockInventoryDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    quantity!: number;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    note?: string;
}