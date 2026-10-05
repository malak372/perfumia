/**
 * @file reserve-inventory.dto.ts
 * @description
 * Defines and validates data required to reserve
 * available inventory for an order.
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

export class ReserveInventoryDto {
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