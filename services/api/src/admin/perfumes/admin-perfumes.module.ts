/**
 * @file admin-perfumes.module.ts
 * @description
 * Defines the Admin Perfumes module for the PERFUMIA system.
 * Registers the controller and service responsible for administrative
 * perfume management and exports the service for use by other modules.
 *
 * @author Eman
 */

import {
    Module,
} from '@nestjs/common';

import { PerfumeArabicModule } from '../../user/perfumes/perfume-arabic.module.js';
import {
    AdminPerfumesController,
} from './admin-perfumes.controller.js';

import {
    AdminPerfumesService,
} from './admin-perfumes.service.js';

/**
 * Module responsible for organizing the administrative
 * perfume management feature.
 *
 * Registers the AdminPerfumesController for handling API requests
 * and the AdminPerfumesService for processing perfume management
 * operations. The service is exported to allow other modules to
 * reuse its functionality when required.
 */
@Module({
    imports: [PerfumeArabicModule],
    controllers: [
        AdminPerfumesController,
    ],

    providers: [
        AdminPerfumesService,
    ],

    exports: [
        AdminPerfumesService,
    ],
})
export class AdminPerfumesModule { }