import {
  Global,
  Module,
} from '@nestjs/common';

import { StorageService } from './storage.service.js';

/**
 * Registers the shared Supabase storage service.
 *
 * @author Malak
 */
@Global()
@Module({
  providers: [
    StorageService,
  ],

  exports: [
    StorageService,
  ],
})
export class StorageModule {}