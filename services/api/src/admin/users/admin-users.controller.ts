/**
 * @file admin-users.controller.ts
 * @description
 * Handles administrative user management requests in the PERFUMIA system.
 * Provides protected endpoints for retrieving, updating, deleting,
 * restoring, and unlocking user accounts.
 *
 * @author Eman
 */

import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    Patch,
    Query,
} from '@nestjs/common';

import {
    ApiBearerAuth,
    ApiTags,
} from '@nestjs/swagger';

import { Roles } from '../../common/decorators/roles.decorator.js';
import { Role } from '../../common/enums/role.enum.js';

import { AdminUsersService } from './admin-users.service.js';

import { AdminUsersQueryDto } from './dto/admin-users-query.dto.js';
import { UpdateAdminUserDto } from './dto/update-admin-user.dto.js';

/**
 * Controller responsible for administrative user management.
 *
 * All endpoints require administrator privileges and bearer token
 * authentication.
 */
@ApiTags('Admin - Users')
@ApiBearerAuth('access-token')
@Roles(Role.ADMIN)
@Controller('admin/users')
export class AdminUsersController {
    constructor(
        private readonly usersService: AdminUsersService,
    ) { }

    /**
     * Retrieves users based on the provided query filters.
     *
     * @param query Search, role, and account status filters.
     * @returns The filtered list of users.
     */
    @Get()
    findAll(
        @Query()
        query: AdminUsersQueryDto,
    ) {
        return this.usersService.findAll(
            query,
        );
    }

    /**
     * Retrieves a specific user by ID.
     *
     * @param id Unique identifier of the user.
     * @returns The requested user's information.
     */
    @Get(':id')
    findOne(
        @Param('id')
        id: string,
    ) {
        return this.usersService.findOne(
            id,
        );
    }

    /**
     * Updates the information of a specific user.
     *
     * @param id Unique identifier of the user.
     * @param dto User information to update.
     * @returns The updated user information.
     */
    @Patch(':id')
    update(
        @Param('id')
        id: string,

        @Body()
        dto: UpdateAdminUserDto,
    ) {
        return this.usersService.update(
            id,
            dto,
        );
    }

    /**
     * Soft-deletes a user account.
     *
     * The account remains stored in the database and can
     * be restored later.
     *
     * @param id Unique identifier of the user.
     * @returns The result of the soft-delete operation.
     */
    @Delete(':id')
    softDelete(
        @Param('id')
        id: string,
    ) {
        return this.usersService.softDelete(
            id,
        );
    }

    /**
     * Restores a previously soft-deleted user account.
     *
     * @param id Unique identifier of the user.
     * @returns The restored user information.
     */
    @Patch(':id/restore')
    restore(
        @Param('id')
        id: string,
    ) {
        return this.usersService.restore(
            id,
        );
    }

    /**
     * Unlocks a user account that has been locked
     * after unsuccessful authentication attempts.
     *
     * @param id Unique identifier of the user.
     * @returns The result of the account unlock operation.
     */
    @Patch(':id/unlock')
    unlock(
        @Param('id')
        id: string,
    ) {
        return this.usersService.unlock(
            id,
        );
    }
}