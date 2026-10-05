/**
 * @file admin-orders.controller.ts
 * @description
 * Handles administrative order management requests
 * in the PERFUMIA system.
 *
 * Provides protected endpoints for retrieving orders,
 * viewing complete order details, and performing
 * controlled order status transitions.
 *
 * @author Eman
 */

import {
    Body,
    Controller,
    Get,
    Param,
    Patch,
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
    AdminOrdersService,
} from './admin-orders.service.js';

import {
    AdminOrdersQueryDto,
} from './dto/admin-orders-query.dto.js';

import {
    UpdateAdminOrderStatusDto,
} from './dto/update-admin-order-status.dto.js';

@ApiTags(
    'Admin - Orders',
)
@ApiBearerAuth(
    'access-token',
)
@Roles(
    Role.ADMIN,
)
@Controller(
    'admin/orders',
)
export class AdminOrdersController {
    constructor(
        private readonly service:
            AdminOrdersService,
    ) { }

    /**
     * Retrieves orders using administrative
     * filtering and pagination options.
     */
    @Get()
    findAll(
        @Query()
        query: AdminOrdersQueryDto,
    ) {
        return this.service.findAll(
            query,
        );
    }

    /**
     * Retrieves complete information for
     * a specific order.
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
     * Performs a controlled order status transition.
     */
    @Patch(':id/status')
    updateStatus(
        @Param('id')
        id: string,

        @Body()
        dto: UpdateAdminOrderStatusDto,
    ) {
        return this.service.updateStatus(
            id,
            dto,
        );
    }
}