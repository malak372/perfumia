import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { Role } from '../../common/enums/role.enum.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UpdateSettingsDto } from './dto/update-settings.dto.js';
import { ProfileService } from './profile.service.js';

/**
 * Provides authenticated profile and user-settings endpoints.
 *
 * Base route:
 * /user/profile
 *
 * @author Malak
 */
@ApiTags('User Profile')
@ApiBearerAuth('access-token')
@Roles(Role.USER)
@Controller('user/profile')
export class ProfileController {
  constructor(private readonly service: ProfileService) {}

  /**
   * Returns the authenticated user profile together with saved settings.
   *
   * GET /user/profile
   */
  @Get()
  getProfile(@CurrentUser('id') userId: string) {
    return this.service.getProfile(userId);
  }

  /**
   * Updates editable profile fields for the authenticated user.
   *
   * PATCH /user/profile
   */
  @Patch()
  updateProfile(@CurrentUser('id') userId: string, @Body() dto: UpdateProfileDto) {
    return this.service.updateProfile(userId, dto);
  }

  /**
   * Updates notification and language preferences for the authenticated user.
   *
   * PATCH /user/profile/settings
   */
  @Patch('settings')
  updateSettings(@CurrentUser('id') userId: string, @Body() dto: UpdateSettingsDto) {
    return this.service.updateSettings(userId, dto);
  }
}
