import {
  Module,
} from '@nestjs/common';

import {
  AdminSystemSettingsController,
} from './admin-system-settings.controller.js';
import {
  AdminSystemSettingsService,
} from './admin-system-settings.service.js';

@Module({
  controllers: [
    AdminSystemSettingsController,
  ],
  providers: [
    AdminSystemSettingsService,
  ],
  exports: [
    AdminSystemSettingsService,
  ],
})
export class AdminSystemSettingsModule {}
