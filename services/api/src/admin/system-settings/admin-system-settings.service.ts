import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type {
  JsonValue,
} from '@prisma/orm-postgres/target/codec-types';

import {
  PrismaService,
} from '../../prisma/prisma.service.js';

import {
  AdminSystemSettingsQueryDto,
} from './dto/admin-system-settings-query.dto.js';
import {
  UpsertSystemSettingDto,
} from './dto/upsert-system-setting.dto.js';

/**
 * Manages non-secret dynamic application settings.
 * API keys, passwords and credentials must stay in environment/secrets storage.
 */
@Injectable()
export class AdminSystemSettingsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async findAll(
    query: AdminSystemSettingsQueryDto,
  ) {
    let settings =
      await this.prisma.db.orm.public.SystemSetting.all();

    const search =
      query.search
        ?.trim()
        .toLowerCase();

    if (search) {
      settings =
        settings.filter(
          (setting) =>
            setting.key
              .toLowerCase()
              .includes(
                search,
              ) ||
            setting.description
              ?.toLowerCase()
              .includes(
                search,
              ) === true,
        );
    }

    settings.sort(
      (a, b) =>
        a.key.localeCompare(
          b.key,
        ),
    );

    const page =
      query.page ?? 1;
    const limit =
      query.limit ?? 50;
    const total =
      settings.length;
    const start =
      (page - 1) * limit;

    return {
      success: true,
      data:
        settings.slice(
          start,
          start + limit,
        ),
      pagination: {
        page,
        limit,
        total,
        totalPages:
          Math.max(
            1,
            Math.ceil(
              total / limit,
            ),
          ),
      },
    };
  }

  async findOne(
    rawKey: string,
  ) {
    const key =
      this.normalizeKey(
        rawKey,
      );

    const setting =
      await this.prisma.db.orm.public.SystemSetting.first({
        key,
      });

    if (!setting) {
      throw new NotFoundException(
        'System setting not found',
      );
    }

    return {
      success: true,
      setting,
    };
  }

  async upsert(
    rawKey: string,
    dto: UpsertSystemSettingDto,
  ) {
    const key =
      this.normalizeKey(
        rawKey,
      );

    this.assertNonSecretKey(
      key,
    );

    const value =
      this.toJsonValue(
        dto.value,
      );

    const description =
      dto.description ===
      undefined
        ? undefined
        : dto.description.trim() ||
          null;

    const existing =
      await this.prisma.db.orm.public.SystemSetting.first({
        key,
      });

    if (existing) {
      const updateData: {
        value: JsonValue;
        description?: string | null;
      } = {
        value,
      };

      if (
        description !==
        undefined
      ) {
        updateData.description =
          description;
      }

      const updated =
        await this.prisma.db.orm.public.SystemSetting
          .where({
            id:
              existing.id,
          })
          .update(
            updateData,
          );

      return {
        success: true,
        created:
          false,
        setting:
          updated,
      };
    }

    const created =
      await this.prisma.db.orm.public.SystemSetting.create({
        key,
        value,
        description:
          description ?? null,
      });

    return {
      success: true,
      created:
        true,
      setting:
        created,
    };
  }

  private normalizeKey(
    rawKey: string,
  ) {
    const key =
      rawKey.trim();

    if (!key) {
      throw new BadRequestException(
        'Setting key cannot be empty',
      );
    }

    if (
      key.length > 150
    ) {
      throw new BadRequestException(
        'Setting key must be 150 characters or fewer',
      );
    }

    if (
      !/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(
        key,
      )
    ) {
      throw new BadRequestException(
        'Setting key may contain only letters, numbers, dots, underscores, colons, and hyphens',
      );
    }

    return key;
  }

  private assertNonSecretKey(
    key: string,
  ) {
    const normalized =
      key
        .toLowerCase()
        .replace(
          /[._:-]/g,
          '',
        );

    const forbidden = [
      'password',
      'secret',
      'apikey',
      'token',
      'credential',
      'authorization',
      'privatekey',
    ];

    if (
      forbidden.some(
        (term) =>
          normalized.includes(
            term,
          ),
      )
    ) {
      throw new BadRequestException(
        'Secrets must not be stored in SystemSetting; use environment/secrets configuration instead',
      );
    }
  }

  private toJsonValue(
    value: unknown,
  ): JsonValue {
    if (
      value ===
      undefined
    ) {
      throw new BadRequestException(
        'Setting value is required',
      );
    }

    try {
      const serialized =
        JSON.stringify(
          value,
        );

      if (
        serialized ===
        undefined
      ) {
        throw new Error(
          'Not JSON serializable',
        );
      }

      return JSON.parse(
        serialized,
      ) as JsonValue;
    } catch {
      throw new BadRequestException(
        'Setting value must be JSON-compatible',
      );
    }
  }
}
