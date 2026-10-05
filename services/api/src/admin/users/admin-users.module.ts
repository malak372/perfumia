/**
 * @file admin-users.module.ts
 * @description
 * Defines the Admin Users module for the PERFUMIA system.
 * This module connects the admin users controller with its corresponding
 * service to provide administrative user management functionality.
 *
 * @author Eman
 */

import { Module } from '@nestjs/common';

import { AdminUsersController } from './admin-users.controller.js';
import { AdminUsersService } from './admin-users.service.js';

/**
 * AdminUsersModule
 *
 * Organizes the administrative user management feature and registers
 * the components required to handle admin-level user operations.
 *
 * Components:
 * - AdminUsersController: Handles incoming administrative requests
 *   related to user management.
 *
 * - AdminUsersService: Contains the business logic required to retrieve,
 *   manage, and process user-related data.
 *
 */
@Module({
    controllers: [
        AdminUsersController,
    ],

    providers: [
        AdminUsersService,
    ],
})
export class AdminUsersModule { }