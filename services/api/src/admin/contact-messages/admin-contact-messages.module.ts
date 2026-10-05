/**
 * @file admin-contact-messages.module.ts
 * @description
 * Registers administrative contact message
 * management for PERFUMIA.
 *
 * @author Eman
 */

import {
    Module,
} from '@nestjs/common';

import {
    AdminContactMessagesController,
} from './admin-contact-messages.controller.js';

import {
    AdminContactMessagesService,
} from './admin-contact-messages.service.js';

@Module({
    controllers: [
        AdminContactMessagesController,
    ],

    providers: [
        AdminContactMessagesService,
    ],

    exports: [
        AdminContactMessagesService,
    ],
})
export class AdminContactMessagesModule { }