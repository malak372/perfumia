import {
  Global,
  Module,
} from '@nestjs/common';
import { GuestAccessService } from './guest-access.service.js';

/**
 * Registers the guest-access service used to protect guest recommendations, orders, and payments.
 *
 * @author Malak
 */
@Global()
@Module({
  providers: [
    GuestAccessService,
  ],
  exports: [
    GuestAccessService,
  ],
})
export class GuestAccessModule {}
