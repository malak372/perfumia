import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UpdateSettingsDto } from './dto/update-settings.dto.js';

/**
 * Provides authenticated profile retrieval, profile updates, and user preference/settings updates.
 *
 * @author Malak
 */
@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns the authenticated user profile and ensures user settings are available.
   */
  async getProfile(userId: string) {
    const user = await this.prisma.db.orm.public.User.first({ id: userId });
    if (!user || user.deletedAt) throw new NotFoundException('User not found');

    let settings = await this.prisma.db.orm.public.UserSettings.first({ userId });
    if (!settings) {
      settings = await this.prisma.db.orm.public.UserSettings.create({ userId });
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      settings,
    };
  }

  /**
   * Updates editable profile data owned by the authenticated user.
   */
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const updated = await this.prisma.db.orm.public.User.where({ id: userId }).update({
      ...(dto.name !== undefined ? { name: dto.name } : {}),
    });
    if (!updated) throw new NotFoundException('User not found');
    return updated;
  }

  /**
   * Creates or updates persisted user notification and language preferences.
   */
  async updateSettings(userId: string, dto: UpdateSettingsDto) {
    const existing = await this.prisma.db.orm.public.UserSettings.first({ userId });
    if (!existing) {
      return this.prisma.db.orm.public.UserSettings.create({ userId, ...dto });
    }
    return this.prisma.db.orm.public.UserSettings.where({ userId }).update(dto);
  }
}
