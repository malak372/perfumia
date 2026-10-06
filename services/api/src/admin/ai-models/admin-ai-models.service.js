var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { BadRequestException, ConflictException, Injectable, NotFoundException, } from '@nestjs/common';
import { PrismaService, } from '../../prisma/prisma.service.js';
let AdminAiModelsService = class AdminAiModelsService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(dto) {
        const name = this.normalizeRequiredString(dto.name, 'Name');
        const modelIdentifier = this.normalizeRequiredString(dto.modelIdentifier, 'Model identifier');
        const purpose = dto.purpose ??
            'PERFUME_RECOMMENDATION';
        await this.ensureUniqueModel(dto.provider, modelIdentifier, purpose);
        this.validateConfiguration(dto.configuration);
        const configuration = dto.configuration ===
            undefined
            ? null
            : this.toJsonValue(dto.configuration);
        return this.prisma.db.orm.public.AiModel.create({
            name,
            provider: dto.provider,
            modelIdentifier,
            purpose,
            enabled: dto.enabled ??
                true,
            priority: dto.priority ??
                1,
            configuration,
        });
    }
    async findAll(query) {
        let models = await this.prisma.db.orm.public.AiModel.all();
        if (query.provider) {
            models =
                models.filter((model) => model.provider ===
                    query.provider);
        }
        if (query.purpose) {
            models =
                models.filter((model) => model.purpose ===
                    query.purpose);
        }
        if (query.status ===
            'enabled') {
            models =
                models.filter((model) => model.enabled);
        }
        if (query.status ===
            'disabled') {
            models =
                models.filter((model) => !model.enabled);
        }
        if (query.search) {
            const search = query.search
                .trim()
                .toLowerCase();
            if (search) {
                models =
                    models.filter((model) => model.name
                        .toLowerCase()
                        .includes(search) ||
                        model.modelIdentifier
                            .toLowerCase()
                            .includes(search) ||
                        model.provider
                            .toLowerCase()
                            .includes(search));
            }
        }
        models.sort((a, b) => {
            if (a.priority !==
                b.priority) {
                return (a.priority -
                    b.priority);
            }
            return a.name.localeCompare(b.name);
        });
        return this.paginate(models, query.page, query.limit);
    }
    async findOne(id) {
        const model = await this.ensureExists(id);
        return {
            success: true,
            model,
        };
    }
    async update(id, dto) {
        const existing = await this.ensureExists(id);
        const provider = dto.provider ??
            existing.provider;
        const modelIdentifier = dto.modelIdentifier !==
            undefined
            ? this.normalizeRequiredString(dto.modelIdentifier, 'Model identifier')
            : existing.modelIdentifier;
        const purpose = dto.purpose ??
            existing.purpose;
        if (provider !==
            existing.provider ||
            modelIdentifier !==
                existing.modelIdentifier ||
            purpose !==
                existing.purpose) {
            await this.ensureUniqueModel(provider, modelIdentifier, purpose, id);
        }
        this.validateConfiguration(dto.configuration);
        const updateData = {};
        if (dto.name !==
            undefined) {
            updateData.name =
                this.normalizeRequiredString(dto.name, 'Name');
        }
        if (dto.provider !==
            undefined) {
            updateData.provider =
                dto.provider;
        }
        if (dto.modelIdentifier !==
            undefined) {
            updateData.modelIdentifier =
                modelIdentifier;
        }
        if (dto.purpose !==
            undefined) {
            updateData.purpose =
                dto.purpose;
        }
        if (dto.enabled !==
            undefined) {
            updateData.enabled =
                dto.enabled;
        }
        if (dto.priority !==
            undefined) {
            updateData.priority =
                dto.priority;
        }
        if (dto.configuration !==
            undefined) {
            updateData.configuration =
                this.toJsonValue(dto.configuration);
        }
        if (Object.keys(updateData).length ===
            0) {
            throw new BadRequestException('No AI model fields were provided for update');
        }
        const updated = await this.prisma.db.orm.public.AiModel
            .where({
            id,
        })
            .update(updateData);
        if (!updated) {
            throw new NotFoundException('AI model not found');
        }
        return {
            success: true,
            model: updated,
        };
    }
    async enable(id) {
        await this.ensureExists(id);
        const updated = await this.prisma.db.orm.public.AiModel
            .where({
            id,
        })
            .update({
            enabled: true,
        });
        if (!updated) {
            throw new NotFoundException('AI model not found');
        }
        return {
            success: true,
            model: updated,
        };
    }
    async disable(id) {
        await this.ensureExists(id);
        const updated = await this.prisma.db.orm.public.AiModel
            .where({
            id,
        })
            .update({
            enabled: false,
        });
        if (!updated) {
            throw new NotFoundException('AI model not found');
        }
        return {
            success: true,
            model: updated,
        };
    }
    async ensureExists(id) {
        const model = await this.prisma.db.orm.public.AiModel.first({
            id,
        });
        if (!model) {
            throw new NotFoundException('AI model not found');
        }
        return model;
    }
    async ensureUniqueModel(provider, modelIdentifier, purpose, excludeId) {
        const models = await this.prisma.db.orm.public.AiModel
            .where({
            provider,
        })
            .all();
        const duplicate = models.find((model) => model.modelIdentifier ===
            modelIdentifier &&
            model.purpose ===
                purpose &&
            model.id !==
                excludeId);
        if (duplicate) {
            throw new ConflictException('An AI model with the same provider, model identifier, and purpose already exists');
        }
    }
    validateConfiguration(configuration) {
        if (configuration ===
            undefined) {
            return;
        }
        const forbiddenTerms = [
            'apikey',
            'api_key',
            'api-key',
            'secret',
            'token',
            'password',
            'credential',
            'authorization',
        ];
        const containsSecretKey = this.containsForbiddenKey(configuration, forbiddenTerms);
        if (containsSecretKey) {
            throw new BadRequestException('AI model configuration must not contain API keys, tokens, passwords, or other secrets');
        }
    }
    containsForbiddenKey(value, forbiddenTerms) {
        if (value ===
            null ||
            typeof value !==
                'object') {
            return false;
        }
        if (Array.isArray(value)) {
            return value.some((item) => this.containsForbiddenKey(item, forbiddenTerms));
        }
        for (const [key, nestedValue,] of Object.entries(value)) {
            const normalizedKey = key
                .toLowerCase()
                .replace(/\s+/g, '');
            if (forbiddenTerms.some((term) => normalizedKey.includes(term))) {
                return true;
            }
            if (this.containsForbiddenKey(nestedValue, forbiddenTerms)) {
                return true;
            }
        }
        return false;
    }
    toJsonValue(value) {
        try {
            return JSON.parse(JSON.stringify(value));
        }
        catch {
            throw new BadRequestException('AI model configuration must contain valid JSON-compatible values');
        }
    }
    normalizeRequiredString(value, fieldName) {
        const normalized = value.trim();
        if (!normalized) {
            throw new BadRequestException(`${fieldName} cannot be empty`);
        }
        return normalized;
    }
    paginate(records, requestedPage, limit) {
        const total = records.length;
        const totalPages = total ===
            0
            ? 0
            : Math.ceil(total /
                limit);
        const page = totalPages ===
            0
            ? 1
            : Math.min(requestedPage, totalPages);
        const start = (page - 1) *
            limit;
        return {
            success: true,
            pagination: {
                page,
                limit,
                total,
                totalPages,
                hasNextPage: page <
                    totalPages,
                hasPreviousPage: page >
                    1,
            },
            models: records.slice(start, start +
                limit),
        };
    }
};
AdminAiModelsService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], AdminAiModelsService);
export { AdminAiModelsService };
//# sourceMappingURL=admin-ai-models.service.js.map