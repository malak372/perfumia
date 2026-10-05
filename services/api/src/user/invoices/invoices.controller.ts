import {
  Controller,
  Get,
  Param,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { Role } from '../../common/enums/role.enum.js';
import { InvoicesService } from './invoices.service.js';

/**
 * Provides authenticated user endpoints for viewing issued invoices.
 *
 * Base route:
 * /user/invoices
 *
 * @author Malak
 */
@ApiTags('User Invoices')
@ApiBearerAuth('access-token')
@Roles(Role.USER)
@Controller('user/invoices')
export class InvoicesController {
  constructor(
    private readonly service: InvoicesService,
  ) {}

  /**
   * Returns all invoices owned by the authenticated user.
   *
   * GET /user/invoices
   */
  @Get()
  list(
    @CurrentUser('id')
    userId: string,
  ) {
    return this.service.list(userId);
  }

  /**
   * Returns one invoice after verifying authenticated-user ownership.
   *
   * GET /user/invoices/:id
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
}
