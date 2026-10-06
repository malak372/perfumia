import { PrismaService } from '../../prisma/prisma.service.js';
import { AdminAiModelsQueryDto } from './dto/admin-ai-models-query.dto.js';
import { CreateAdminAiModelDto } from './dto/create-admin-ai-model.dto.js';
import { UpdateAdminAiModelDto } from './dto/update-admin-ai-model.dto.js';
export declare class AdminAiModelsService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    create(dto: CreateAdminAiModelDto): Promise<import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "AiModel", "public">>;
    findAll(query: AdminAiModelsQueryDto): Promise<{
        success: boolean;
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
        };
        models: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "AiModel", "public">[];
    }>;
    findOne(id: string): Promise<{
        success: boolean;
        model: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "AiModel", "public">;
    }>;
    update(id: string, dto: UpdateAdminAiModelDto): Promise<{
        success: boolean;
        model: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "AiModel", "public">;
    }>;
    enable(id: string): Promise<{
        success: boolean;
        model: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "AiModel", "public">;
    }>;
    disable(id: string): Promise<{
        success: boolean;
        model: import("@prisma/orm-family-sql/orm-client").DefaultModelRow<import("../../prisma/contract.js").Contract, "AiModel", "public">;
    }>;
    private ensureExists;
    private ensureUniqueModel;
    private validateConfiguration;
    private containsForbiddenKey;
    private toJsonValue;
    private normalizeRequiredString;
    private paginate;
}
