/**
 * @file admin-users-query.dto.ts
 * @description
 * Defines and validates the query parameters used to filter users
 * in the PERFUMIA administrative user management API.
 *
 * @author Eman
 */

import {
    IsIn,
    IsOptional,
    IsString,
} from 'class-validator';

/**
 * Data Transfer Object used for administrative user queries.
 *
 * Supports filtering users by search value, system role,
 * and account status.
 */
export class AdminUsersQueryDto {
    /**
     * Optional text value used to search for users.
     */
    @IsOptional()
    @IsString()
    search?: string;

    /**
     * Optional role filter.
     * Accepts either USER or ADMIN.
     */
    @IsOptional()
    @IsIn([
        'USER',
        'ADMIN',
    ])
    role?: 'USER' | 'ADMIN';

    /**
     * Optional account status filter.
     *
     * - active: Returns active user accounts.
     * - deleted: Returns soft-deleted user accounts.
     * - all: Returns both active and deleted accounts.
     */
    @IsOptional()
    @IsIn([
        'active',
        'deleted',
        'all',
    ])
    status?:
        | 'active'
        | 'deleted'
        | 'all';
}