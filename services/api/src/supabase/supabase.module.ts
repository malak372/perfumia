import { Global, Module } from '@nestjs/common';

import { SupabaseService } from './supabase.service.js';

/**
 * Registers and exports the shared Supabase integration service.
 *
 * @author Malak
 */
@Global()
@Module({
  providers: [SupabaseService],
  exports: [SupabaseService],
})
export class SupabaseModule {}