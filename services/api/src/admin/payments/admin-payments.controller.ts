/**
 * @file admin-payments.controller.ts
 * @description
 * Handles administrative payment monitoring
 * for the PERFUMIA system.
 *
 * Payment state is controlled by the payment provider
 * integration and webhook processing. Administrative
 * endpoints therefore expose payment information
 * without manually overriding provider state.
 *
 * @author Eman
 */

import {
    Controller,
    Get,
    Param,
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
    AdminPaymentsService,
} from './admin-payments.service.js';

import {
    AdminPaymentsQueryDto,
} from './dto/admin-payments-query.dto.js';

import {
    AdminPaymentEventsQueryDto,
} from './dto/admin-payment-events-query.dto.js';

@ApiTags('Admin - Payments')
@ApiBearerAuth('access-token')
@Roles(Role.ADMIN)
@Controller('admin/payments')
export class AdminPaymentsController {
    constructor(
        private readonly service:
            AdminPaymentsService,
    ) { }

    /**
     * Retrieves payments.
     */
    @Get()
    findAll(
        @Query()
        query: AdminPaymentsQueryDto,
    ) {
        return this.service.findAll(
            query,
        );
    }

    /**
     * Retrieves Stripe/provider payment events.
     *
     * This route must remain before :id.
     */
    @Get('events')
    findEvents(
        @Query()
        query: AdminPaymentEventsQueryDto,
    ) {
        return this.service.findEvents(
            query,
        );
    }

    /**
     * Retrieves a specific payment with
     * its related order, customer, events,
     * and support tickets.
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
}