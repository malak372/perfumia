/**
 * @file admin-dashboard.controller.ts
 * @description
 * Handles administrative dashboard requests in the PERFUMIA system.
 * This controller provides protected endpoints for retrieving dashboard
 * data and is accessible only to authenticated administrators.
 *
 * @author Eman
 */

import {
    Controller,
    Get,
} from '@nestjs/common';

import {
    ApiBearerAuth,
    ApiTags,
} from '@nestjs/swagger';

import { Roles } from '../../common/decorators/roles.decorator.js';
import { Role } from '../../common/enums/role.enum.js';

import { AdminDashboardService } from './admin-dashboard.service.js';

/**
 * Controller responsible for the administrative dashboard.
 *
 * All routes in this controller require administrator privileges
 * and use bearer token authentication.
 *
 * @author Eman
 */
@ApiTags('Admin - Dashboard')
@ApiBearerAuth('access-token')
@Roles(Role.ADMIN)
@Controller('admin/dashboard')
export class AdminDashboardController {
    constructor(
        private readonly dashboardService: AdminDashboardService,
    ) { }

    /**
     * Retrieves the main administrative dashboard data.
     *
     * @returns Dashboard statistics and administrative overview data.
     */
    @Get()
    getDashboard() {
        return this.dashboardService.getDashboard();
    }
}