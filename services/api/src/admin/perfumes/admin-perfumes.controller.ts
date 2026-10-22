/**
 * @file admin-perfumes.controller.ts
 * @description
 * Handles administrative perfume management requests in the PERFUMIA system.
 * Provides protected endpoints for creating, retrieving, updating,
 * activating, and deactivating perfume records.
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
    Post,
    Query,
    UploadedFile,
    UseInterceptors,
} from '@nestjs/common';

import {
    ApiBearerAuth,
    ApiBody,
    ApiConsumes,
    ApiTags,
} from '@nestjs/swagger';

import {
    FileInterceptor,
} from '@nestjs/platform-express';

import {
    Roles,
} from '../../common/decorators/roles.decorator.js';

import {
    Role,
} from '../../common/enums/role.enum.js';

import {
    AdminPerfumesService,
} from './admin-perfumes.service.js';

import {
    AdminPerfumesQueryDto,
} from './dto/admin-perfumes-query.dto.js';

import {
    CreateAdminPerfumeDto,
} from './dto/create-admin-perfume.dto.js';

import {
    UpdateAdminPerfumeDto,
} from './dto/update-admin-perfume.dto.js';

/**
 * Controller responsible for administrative perfume management.
 *
 * All endpoints require administrator privileges and bearer token
 * authentication. Perfume operations are delegated to the
 * AdminPerfumesService.
 */
@ApiTags(
    'Admin - Perfumes',
)
@ApiBearerAuth(
    'access-token',
)
@Roles(
    Role.ADMIN,
)
@Controller(
    'admin/perfumes',
)
export class AdminPerfumesController {
    constructor(
        private readonly service:
            AdminPerfumesService,
    ) { }

    /**
     * Creates a new perfume in the system.
     *
     * @param dto Data required to create the perfume.
     * @returns The newly created perfume.
     */
    @Post()
    create(
        @Body()
        dto: CreateAdminPerfumeDto,
    ) {
        return this.service.create(
            dto,
        );
    }

    /**
     * Retrieves perfumes using the provided filtering,
     * search, and pagination parameters.
     *
     * @param query Administrative perfume query parameters.
     * @returns The filtered and paginated perfume records.
     */
    @Get()
    findAll(
        @Query()
        query: AdminPerfumesQueryDto,
    ) {
        return this.service.findAll(
            query,
        );
    }

    /**
     * Retrieves a specific perfume and its related
     * inventory information.
     *
     * @param id Unique identifier of the perfume.
     * @returns The requested perfume and associated inventory data.
     */
    /** Persist an AI translation of the admin-saved English perfume description. */
    @Post(':id/generate-arabic-description')
    generateArabicDescription(@Param('id') id: string) {
        return this.service.generateArabicDescription(id);
    }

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
     * Updates an existing perfume.
     *
     * Only fields provided in the request body are processed
     * by the service.
     *
     * @param id Unique identifier of the perfume.
     * @param dto Perfume information to update.
     * @returns The updated perfume.
     */
    @Patch(':id')
    update(
        @Param('id')
        id: string,

        @Body()
        dto: UpdateAdminPerfumeDto,
    ) {
        return this.service.update(
            id,
            dto,
        );
    }

    /**
     * Uploads or replaces the image used for a perfume.
     * The actual file is stored by the backend in Supabase Storage.
     */
    @Post(':id/image')
    @UseInterceptors(
        FileInterceptor(
            'file',
            {
                limits: {
                    fileSize:
                        8 * 1024 * 1024,
                    files: 1,
                },
            },
        ),
    )
    @ApiConsumes(
        'multipart/form-data',
    )
    @ApiBody({
        schema: {
            type: 'object',
            required: [
                'file',
            ],
            properties: {
                file: {
                    type: 'string',
                    format: 'binary',
                },
            },
        },
    })
    uploadImage(
        @Param('id')
        id: string,

        @UploadedFile()
        file: any,
    ) {
        return this.service.uploadImage(
            id,
            file,
        );
    }

    /**
     * Removes the assigned image from a perfume.
     */
    @Delete(':id/image')
    removeImage(
        @Param('id')
        id: string,
    ) {
        return this.service.removeImage(
            id,
        );
    }

    /**
     * Activates a perfume in the system.
     *
     * @param id Unique identifier of the perfume.
     * @returns The activated perfume.
     */
    @Patch(':id/activate')
    activate(
        @Param('id')
        id: string,
    ) {
        return this.service.activate(
            id,
        );
    }

    /**
     * Deactivates a perfume without removing its
     * database record.
     *
     * @param id Unique identifier of the perfume.
     * @returns The deactivated perfume.
     */
    @Patch(':id/deactivate')
    deactivate(
        @Param('id')
        id: string,
    ) {
        return this.service.deactivate(
            id,
        );
    }
}