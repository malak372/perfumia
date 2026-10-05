/**
 * @file admin-contact-messages.controller.ts
 * @description
 * Handles administrative contact message management
 * for the PERFUMIA system.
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
    AdminContactMessagesService,
} from './admin-contact-messages.service.js';

import {
    AdminContactMessagesQueryDto,
} from './dto/admin-contact-messages-query.dto.js';

import {
    ReplyContactMessageDto,
} from './dto/reply-contact-message.dto.js';

import {
    UpdateContactMessageStatusDto,
} from './dto/update-contact-message-status.dto.js';

@ApiTags('Admin - Contact Messages')
@ApiBearerAuth('access-token')
@Roles(Role.ADMIN)
@Controller('admin/contact-messages')
export class AdminContactMessagesController {
    constructor(
        private readonly service:
            AdminContactMessagesService,
    ) { }

    /**
     * Retrieves contact messages.
     */
    @Get()
    findAll(
        @Query()
        query: AdminContactMessagesQueryDto,
    ) {
        return this.service.findAll(
            query,
        );
    }

    /**
     * Retrieves one contact message.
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
     * Updates the administrative state
     * of a contact message.
     */
    @Patch(':id/status')
    updateStatus(
        @Param('id')
        id: string,

        @Body()
        dto: UpdateContactMessageStatusDto,
    ) {
        return this.service.updateStatus(
            id,
            dto,
        );
    }

    /**
     * Stores an administrator reply.
     */
    @Patch(':id/reply')
    reply(
        @Param('id')
        id: string,

        @Body()
        dto: ReplyContactMessageDto,
    ) {
        return this.service.reply(
            id,
            dto,
        );
    }
}