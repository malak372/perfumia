/**
 * @file admin-bins.controller.ts
 * @description
 * Handles administrative storage bin management requests
 * in the PERFUMIA system. Provides protected endpoints for
 * creating, retrieving, updating, assigning perfumes,
 * unassigning perfumes, and resolving bins by marker value.
 *
 * @author Eman
 */

import {
    Body,
    Controller,
    Get,
    Param,
    Patch,
    Post,
    Query,
} from '@nestjs/common';

import {
    ApiBearerAuth,
    ApiTags,
} from '@nestjs/swagger';

import {
    Roles,
} from '../../common/decorators/roles.decorator.js';

import {
    Role,
} from '../../common/enums/role.enum.js';

import {
    AdminBinsService,
} from './admin-bins.service.js';

import {
    AdminBinsQueryDto,
} from './dto/admin-bins-query.dto.js';

import {
    AssignBinPerfumeDto,
} from './dto/assign-bin-perfume.dto.js';

import {
    CreateAdminBinDto,
} from './dto/create-admin-bin.dto.js';

import {
    UpdateAdminBinDto,
} from './dto/update-admin-bin.dto.js';

/**
 * Controller responsible for administrative storage bin management.
 *
 * All endpoints require administrator privileges and bearer token
 * authentication. Bin operations are delegated to the
 * AdminBinsService.
 */
@ApiTags(
    'Admin - Bins',
)
@ApiBearerAuth(
    'access-token',
)
@Roles(
    Role.ADMIN,
)
@Controller(
    'admin/bins',
)
export class AdminBinsController {
    constructor(
        private readonly service:
            AdminBinsService,
    ) { }

    /**
     * Creates a new storage bin.
     *
     * The bin is registered with its physical position,
     * capacity, marker information, and optional perfume assignment.
     *
     * @param dto Data required to create the bin.
     * @returns The newly created storage bin.
     */
    @Post()
    create(
        @Body()
        dto: CreateAdminBinDto,
    ) {
        return this.service.create(
            dto,
        );
    }

    /**
     * Retrieves storage bins using filtering,
     * searching, and pagination parameters.
     *
     * @param query Administrative bin query parameters.
     * @returns Filtered and paginated storage bins.
     */
    @Get()
    findAll(
        @Query()
        query: AdminBinsQueryDto,
    ) {
        return this.service.findAll(
            query,
        );
    }

    /**
     * Resolves a storage bin using its QR or ArUco marker value.
     *
     * This endpoint can be used to verify the physical bin
     * identified by a scanned marker.
     *
     * @param markerValue Marker value detected from the bin.
     * @returns The matching bin and its assigned perfume.
     */
    @Get(
        'marker/:markerValue',
    )
    findByMarker(
        @Param(
            'markerValue',
        )
        markerValue: string,
    ) {
        return this.service.findByMarker(
            markerValue,
        );
    }

    /**
     * Retrieves a specific storage bin together with
     * its perfume assignment and inventory history.
     *
     * @param id Unique identifier of the bin.
     * @returns The requested bin and related information.
     */
    @Get(':id')
    findOne(
        @Param('id')
        id: string,
    ) {
        return this.service.findOne(
            id,
        );
    }

    /**
     * Updates the metadata of an existing storage bin.
     *
     * Inventory quantities are not modified through this endpoint.
     *
     * @param id Unique identifier of the bin.
     * @param dto Bin information to update.
     * @returns The updated storage bin.
     */
    @Patch(':id')
    update(
        @Param('id')
        id: string,

        @Body()
        dto: UpdateAdminBinDto,
    ) {
        return this.service.update(
            id,
            dto,
        );
    }

    /**
     * Assigns a perfume to a storage bin.
     *
     * A bin containing inventory cannot be reassigned
     * to another perfume.
     *
     * @param id Unique identifier of the bin.
     * @param dto Perfume assignment information.
     * @returns The bin with its updated perfume assignment.
     */
    @Patch(
        ':id/perfume',
    )
    assignPerfume(
        @Param('id')
        id: string,

        @Body()
        dto: AssignBinPerfumeDto,
    ) {
        return this.service.assignPerfume(
            id,
            dto.perfumeId,
        );
    }

    /**
     * Removes the perfume assignment from a storage bin.
     *
     * The operation is allowed only when the bin does not
     * contain physical or reserved inventory.
     *
     * @param id Unique identifier of the bin.
     * @returns The bin after removing its perfume assignment.
     */
    @Patch(
        ':id/perfume/unassign',
    )
    unassignPerfume(
        @Param('id')
        id: string,
    ) {
        return this.service.unassignPerfume(
            id,
        );
    }
}