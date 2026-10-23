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

import { EmailModule } from '../../email/email.module.js';

import {
    AdminContactMessagesController,
} from './admin-contact-messages.controller.js';

import {
    AdminContactMessagesService,
} from './admin-contact-messages.service.js';

@Module({
    imports: [EmailModule],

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