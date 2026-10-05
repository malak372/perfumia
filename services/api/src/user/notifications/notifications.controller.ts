import { Controller, Get, Patch, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { Role } from '../../common/enums/role.enum.js';
import { NotificationsService } from './notifications.service.js';

/**
 * Provides authenticated endpoints for reading and updating in-app notifications.
 *
 * Base route:
 * /user/notifications
 *
 * @author Malak
 */
@ApiTags('User Notifications')
@ApiBearerAuth('access-token')
@Roles(Role.USER)
@Controller('user/notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}
  /**
   * Returns the authenticated user notification feed.
   *
   * GET /user/notifications
   */
  @Get() list(@CurrentUser('id') userId: string) { return this.service.list(userId); }
  /**
   * Marks all unread notifications for the authenticated user as read.
   *
   * PATCH /user/notifications/read-all
   */
  @Patch('read-all') markAllRead(@CurrentUser('id') userId: string) { return this.service.markAllRead(userId); }
  /**
   * Marks a specific owned notification as read.
   *
   * PATCH /user/notifications/:id/read
   */
  @Patch(':id/read') markRead(@CurrentUser('id') userId: string, @Param('id') id: string) { return this.service.markRead(userId, id); }
}
