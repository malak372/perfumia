import {
  Module,
} from '@nestjs/common';

import {
  APP_GUARD,
} from '@nestjs/core';

import {
  ConfigModule,
} from '@nestjs/config';

import { AppController } from './app.controller.js';

import { validateEnv } from './config/env.validation.js';

import { PrismaModule } from './prisma/prisma.module.js';
import { SupabaseModule } from './supabase/supabase.module.js';

import { AuthModule } from './auth/auth.module.js';

import { StorageModule } from './storage/storage.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';
import { UserModule } from './user/user.module.js';
import { SystemModule } from './system/system.module.js';

import { AdminModule } from './admin/admin.module.js';

import { AuthGuard } from './common/guards/auth.guard.js';
import { RolesGuard } from './common/guards/roles.guard.js';
import { RateLimitGuard } from './common/guards/rate-limit.guard.js';

/**
 * Acts as the root NestJS module for the PERFUMIA backend.
 *
 * Responsibilities:
 * - Load and validate application configuration.
 * - Register database, authentication, storage, realtime, user, and system modules.
 * - Apply global rate-limit, authentication, and role guards.
 *
 * @author All Team
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate: validateEnv,
    }),

    PrismaModule,

    SupabaseModule,

    AuthModule,

    StorageModule,

    RealtimeModule,

    AdminModule,
    UserModule,

    SystemModule,
  ],

  controllers: [
    AppController,
  ],

  providers: [
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },

    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },

    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule { }