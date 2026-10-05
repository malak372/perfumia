/**
 * @file admin-inventory.controller.ts
 * @description
 * Handles administrative inventory management requests
 * in the PERFUMIA system.
 *
 * Provides protected endpoints for viewing inventory,
 * inspecting movement history, restocking, reserving,
 * releasing, picking, and correcting inventory.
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
    AdminInventoryService,
} from './admin-inventory.service.js';

import {
    AdjustInventoryDto,
} from './dto/adjust-inventory.dto.js';

import {
    AdminInventoryQueryDto,
} from './dto/admin-inventory-query.dto.js';

import {
    InventoryMovementsQueryDto,
} from './dto/inventory-movements-query.dto.js';

import {
    PickInventoryDto,
} from './dto/pick-inventory.dto.js';

import {
    ReleaseInventoryDto,
} from './dto/release-inventory.dto.js';

import {
    ReserveInventoryDto,
} from './dto/reserve-inventory.dto.js';

import {
    RestockInventoryDto,
} from './dto/restock-inventory.dto.js';

/**
 * Controller responsible for administrative inventory management.
 *
 * All endpoints require administrator privileges and bearer token
 * authentication. Inventory operations are delegated to the
 * AdminInventoryService.
 */
@ApiTags(
    'Admin - Inventory',
)
@ApiBearerAuth(
    'access-token',
)
@Roles(
    Role.ADMIN,
)
@Controller(
    'admin/inventory',
)
export class AdminInventoryController {
    constructor(
        private readonly service:
            AdminInventoryService,
    ) { }

    /**
     * Retrieves current inventory information.
     */
    @Get()
    findAll(
        @Query()
        query: AdminInventoryQueryDto,
    ) {
        return this.service.findAll(
            query,
        );
    }

    /**
     * Retrieves inventory movement history.
     */
    @Get('movements')
    findMovements(
        @Query()
        query: InventoryMovementsQueryDto,
    ) {
        return this.service.findMovements(
            query,
        );
    }

    /**
     * Retrieves inventory information for a specific bin.
     */
    @Get('bins/:binId')
    findBin(
        @Param('binId')
        binId: string,
    ) {
        return this.service.findBin(
            binId,
        );
    }

    /**
     * Adds physical inventory to a storage bin.
     */
    @Post('bins/:binId/restock')
    restock(
        @Param('binId')
        binId: string,

        @Body()
        dto: RestockInventoryDto,
    ) {
        return this.service.restock(
            binId,
            dto,
        );
    }

    /**
     * Reserves available inventory.
     */
    @Post('bins/:binId/reserve')
    reserve(
        @Param('binId')
        binId: string,

        @Body()
        dto: ReserveInventoryDto,
    ) {
        return this.service.reserve(
            binId,
            dto,
        );
    }

    /**
     * Releases previously reserved inventory.
     */
    @Post('bins/:binId/release')
    release(
        @Param('binId')
        binId: string,

        @Body()
        dto: ReleaseInventoryDto,
    ) {
        return this.service.release(
            binId,
            dto,
        );
    }

    /**
     * Confirms physical retrieval of reserved inventory.
     */
    @Post('bins/:binId/pick')
    pick(
        @Param('binId')
        binId: string,

        @Body()
        dto: PickInventoryDto,
    ) {
        return this.service.pick(
            binId,
            dto,
        );
    }

    /**
     * Corrects the physical quantity stored in a bin.
     */
    @Patch('bins/:binId/adjust')
    adjust(
        @Param('binId')
        binId: string,

        @Body()
        dto: AdjustInventoryDto,
    ) {
        return this.service.adjust(
            binId,
            dto,
        );
    }
}