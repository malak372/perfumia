import { Module } from '@nestjs/common';
import { ProfileController } from './profile.controller.js';
import { ProfileService } from './profile.service.js';

/**
 * Registers the authenticated user profile controller and service.
 *
 * @author Malak
 */
@Module({ controllers: [ProfileController], providers: [ProfileService] })
export class ProfileModule {}
