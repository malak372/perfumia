import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
} from '@nestjs/swagger';

import {
  Roles,
} from '../../common/decorators/roles.decorator.js';
import {
  Role,
} from '../../common/enums/role.enum.js';

import {
  AdminSystemSettingsService,
} from './admin-system-settings.service.js';
import {
  AdminSystemSettingsQueryDto,
} from './dto/admin-system-settings-query.dto.js';
import {
  UpsertSystemSettingDto,
} from './dto/upsert-system-setting.dto.js';

@ApiTags('Admin - System Settings')
@ApiBearerAuth('access-token')
@Roles(Role.ADMIN)
@Controller('admin/system-settings')
export class AdminSystemSettingsController {
  constructor(
    private readonly service: AdminSystemSettingsService,
  ) {}

  @Get()
  findAll(
    @Query()
    query: AdminSystemSettingsQueryDto,
  ) {
    return this.service.findAll(
      query,
    );
  }

  @Get(':key')
  findOne(
    @Param('key')
    key: string,
  ) {
    return this.service.findOne(
      key,
    );
  }

  @Put(':key')
  upsert(
    @Param('key')
    key: string,
    @Body()
    dto: UpsertSystemSettingDto,
  ) {
    return this.service.upsert(
      key,
      dto,
    );
  }
}
