/**
 * @file update-admin-user.dto.ts
 * @description
 * Defines and validates the data that an administrator can provide
 * when updating an existing user in the PERFUMIA system.
 *
 * @author Eman
 */

import {
    IsIn,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';

/**
 * Data Transfer Object used for administrative user updates.
 *
 * Supports updating the user's name and system role.
 * All fields are optional to allow partial updates.
 */
export class UpdateAdminUserDto {
    /**
     * Optional updated name of the user.
     * The value must be a string with a maximum length of 120 characters.
     */
    @IsOptional()
    @IsString()
    @MaxLength(120)
    name?: string;

    /**
     * Optional system role assigned to the user.
     * Accepts either USER or ADMIN.
     */
    @IsOptional()
    @IsIn([
        'USER',
        'ADMIN',
    ])
    role?: 'USER' | 'ADMIN';
}