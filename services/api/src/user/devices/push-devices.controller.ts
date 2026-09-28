import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiTags,
} from '@nestjs/swagger';

import {
  CurrentUser,
} from '../../common/decorators/current-user.decorator.js';

import {
  Roles,
} from '../../common/decorators/roles.decorator.js';

import {
  Role,
} from '../../common/enums/role.enum.js';

import {
  RegisterPushDeviceDto,
} from './dto/register-push-device.dto.js';

import {
  RemovePushDeviceDto,
} from './dto/remove-push-device.dto.js';

import {
  PushDevicesService,
} from './push-devices.service.js';

/**
 * Provides authenticated endpoints for registering and managing
 * Firebase push-notification installations.
 *
 * Responsibilities:
 * - Register or refresh a Firebase Installation ID.
 * - List installations associated with the current user.
 * - Disable an installation during logout or device removal.
 * - Send a real test push during Firebase integration testing.
 *
 * Base route:
 * /user/devices/push
 *
 * @author Malak
 */
@ApiTags('User Push Devices')
@ApiBearerAuth('access-token')
@Roles(Role.USER)
@Controller('user/devices/push')
export class PushDevicesController {
  constructor(
    private readonly service: PushDevicesService,
  ) {}

  /**
   * Returns Firebase installations registered to the current user.
   *
   * GET /user/devices/push
   */
  @Get()
  list(
    @CurrentUser('id')
    userId: string,
  ) {
    return this.service.list(
      userId,
    );
  }

  /**
   * Registers or refreshes one Firebase Installation ID.
   *
   * POST /user/devices/push
   */
  @Post()
  register(
    @CurrentUser('id')
    userId: string,

    @Body()
    dto: RegisterPushDeviceDto,
  ) {
    return this.service.register(
      userId,
      dto,
    );
  }

  /**
   * Disables one Firebase installation.
   *
   * Flutter should call this endpoint before logout when possible.
   *
   * DELETE /user/devices/push
   */
  @Delete()
  deactivate(
    @CurrentUser('id')
    userId: string,

    @Body()
    dto: RemovePushDeviceDto,
  ) {
    return this.service.deactivate(
      userId,
      dto,
    );
  }

  /**
   * Sends a real Firebase push message to all active devices
   * associated with the current user.
   *
   * POST /user/devices/push/test
   */
  @Post('test')
  sendTest(
    @CurrentUser('id')
    userId: string,
  ) {
    return this.service.sendTest(
      userId,
    );
  }
}
