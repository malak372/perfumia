import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiTags,
} from '@nestjs/swagger';
import {
  FileInterceptor,
} from '@nestjs/platform-express';

import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { Role } from '../../common/enums/role.enum.js';
import { CreateTicketDto } from './dto/create-ticket.dto.js';
import { SupportService } from './support.service.js';

/**
 * Provides authenticated complaint and support-ticket endpoints.
 *
 * Responsibilities:
 * - Create and view support tickets.
 * - Validate ticket ownership.
 * - Upload private ticket attachments.
 *
 * @author Malak
 */
@ApiTags('User Support')
@ApiBearerAuth('access-token')
@Roles(Role.USER)
@Controller('user/support')
export class SupportController {
  constructor(
    private readonly service: SupportService,
  ) {}

  /**
   * Creates a new support ticket owned by the authenticated user.
   *
   * POST /user/support
   */
  @Post()
  create(
    @CurrentUser()
    user: any,
    @Body()
    dto: CreateTicketDto,
  ) {
    return this.service.create(
      user,
      dto,
    );
  }

  /**
   * Returns all support tickets owned by the authenticated user.
   *
   * GET /user/support
   */
  @Get()
  list(
    @CurrentUser('id')
    userId: string,
  ) {
    return this.service.list(
      userId,
    );
  }

  /**
   * Returns one support ticket after verifying authenticated-user ownership.
   *
   * GET /user/support/:id
   */
  @Get(':id')
  get(
    @CurrentUser('id')
    userId: string,
    @Param('id')
    id: string,
  ) {
    return this.service.get(
      userId,
      id,
    );
  }

  /**
   * Uploads and associates a private attachment with an owned support ticket.
   *
   * POST /user/support/:id/attachments
   */
  @RateLimit(20, 60_000)
  @Post(':id/attachments')
  @UseInterceptors(
    FileInterceptor(
      'file',
      {
        limits: {
          fileSize:
            10 * 1024 * 1024,
          files:
            1,
        },
      },
    ),
  )
  @ApiConsumes(
    'multipart/form-data',
  )
  @ApiBody({
    schema: {
      type:
        'object',
      required: [
        'file',
      ],
      properties: {
        file: {
          type:
            'string',
          format:
            'binary',
        },
      },
    },
  })
  addAttachment(
    @CurrentUser('id')
    userId: string,
    @Param('id')
    ticketId: string,
    @UploadedFile()
    file: any,
  ) {
    return this.service.addAttachment(
      userId,
      ticketId,
      file,
    );
  }
}
