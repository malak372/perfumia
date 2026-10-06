import {
  Module,
} from '@nestjs/common';

import {
  PersonalizationModule,
} from '../../user/personalization/personalization.module.js';

import {
  AdminQrCodesController,
} from './admin-qr-codes.controller.js';

import {
  AdminQrCodesService,
} from './admin-qr-codes.service.js';

@Module({
  imports: [
    PersonalizationModule,
  ],
  controllers: [
    AdminQrCodesController,
  ],
  providers: [
    AdminQrCodesService,
  ],
  exports: [
    AdminQrCodesService,
  ],
})
export class AdminQrCodesModule {}
