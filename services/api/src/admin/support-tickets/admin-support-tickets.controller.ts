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
  AdminSupportTicketsService,
} from './admin-support-tickets.service.js';
import {
  AdminSupportTicketsQueryDto,
} from './dto/admin-support-tickets-query.dto.js';
import {
  ReplyAdminSupportTicketDto,
} from './dto/reply-admin-support-ticket.dto.js';
import {
  UpdateAdminSupportTicketStatusDto,
} from './dto/update-admin-support-ticket-status.dto.js';

@ApiTags('Admin - Support Tickets')
@ApiBearerAuth('access-token')
@Roles(Role.ADMIN)
@Controller('admin/support-tickets')
export class AdminSupportTicketsController {
  constructor(
    private readonly service: AdminSupportTicketsService,
  ) {}

  @Get()
  findAll(
    @Query()
    query: AdminSupportTicketsQueryDto,
  ) {
    return this.service.findAll(
      query,
    );
  }

  @Get(':id')
  findOne(
    @Param('id')
    id: string,
  ) {
    return this.service.findOne(
      id,
    );
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id')
    id: string,
    @Body()
    dto: UpdateAdminSupportTicketStatusDto,
  ) {
    return this.service.updateStatus(
      id,
      dto,
    );
  }

  @Patch(':id/reply')
  reply(
    @Param('id')
    id: string,
    @Body()
    dto: ReplyAdminSupportTicketDto,
  ) {
    return this.service.reply(
      id,
      dto,
    );
  }
}
