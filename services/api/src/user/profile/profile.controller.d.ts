import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UpdateSettingsDto } from './dto/update-settings.dto.js';
import { ProfileService } from './profile.service.js';
export declare class ProfileController {
    private readonly service;
    constructor(service: ProfileService);
    getProfile(userId: string): Promise<{
        id: string;
        email: string;
        name: string | null;
        role: "USER" | "ADMIN";
        createdAt: Temporal.Instant;
        updatedAt: Temporal.Instant;
        settings: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "UserSettings", "public">;
    }>;
    updateProfile(userId: string, dto: UpdateProfileDto): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "User", "public">>;
    updateSettings(userId: string, dto: UpdateSettingsDto): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "UserSettings", "public"> | null>;
}
