/**
 * @file inventory-movements-query.dto.ts
 * @description
 * Defines filtering and pagination options for
 * administrative inventory movement history.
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

export class InventoryMovementsQueryDto {
    @IsOptional()
    @IsIn([
        'RESTOCK',
        'RESERVE',
        'RELEASE',
        'PICK',
        'ADJUSTMENT',
    ])
    type?:
        | 'RESTOCK'
        | 'RESERVE'
        | 'RELEASE'
        | 'PICK'
        | 'ADJUSTMENT';

    @IsOptional()
    @IsUUID()
    binId?: string;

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