/**
 * @file assign-bin-perfume.dto.ts
 * @description
 * Validates perfume assignment operations for a storage bin.
 *
 * @author Eman
 */

import {
    IsUUID,
} from 'class-validator';

export class AssignBinPerfumeDto {
    @IsUUID()
    perfumeId!: string;
}