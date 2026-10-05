/**
 * @file admin-dashboard.module.ts
 * @description
 * Defines the Admin Dashboard module for the PERFUMIA system.
 * This module connects the admin dashboard controller with its
 * corresponding service to provide administrative dashboard
 * functionality and system statistics.
 * 
 * @author Eman
 *
 */

import { Module } from '@nestjs/common';

import { AdminDashboardController } from './admin-dashboard.controller.js';
import { AdminDashboardService } from './admin-dashboard.service.js';

/**
 * AdminDashboardModule
 *
 * Responsible for organizing the Admin Dashboard feature.
 *
 * Components:
 * - AdminDashboardController: Handles incoming admin dashboard requests
 *   and exposes the required API endpoints.
 *
 * - AdminDashboardService: Contains the business logic required to
 *   retrieve and process dashboard statistics and administrative data.
 */
@Module({
    controllers: [
        AdminDashboardController,
    ],
    providers: [
        AdminDashboardService,
    ],
})
export class AdminDashboardModule { }