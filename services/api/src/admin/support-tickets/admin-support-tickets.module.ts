import {
  Module,
} from '@nestjs/common';

import {
  StorageModule,
} from '../../storage/storage.module.js';
import {
  NotificationsModule,
} from '../../user/notifications/notifications.module.js';

import {
  AdminSupportTicketsController,
} from './admin-support-tickets.controller.js';
import {
  AdminSupportTicketsService,
} from './admin-support-tickets.service.js';

@Module({
  imports: [
    StorageModule,
    NotificationsModule,
  ],
  controllers: [
    AdminSupportTicketsController,
  ],
  providers: [
    AdminSupportTicketsService,
  ],
  exports: [
    AdminSupportTicketsService,
  ],
})
export class AdminSupportTicketsModule {}
