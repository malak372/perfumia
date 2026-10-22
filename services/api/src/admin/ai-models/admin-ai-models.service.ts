/**
 * @file admin-ai-models.service.ts
 * @description
 * Provides administrative AI model management logic
 * for the PERFUMIA system.
 *
 * API credentials and provider secrets are intentionally
 * excluded from AI model configuration.
 *
 * @author Eman
 */

import {
    BadRequestException,
    ConflictException,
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
    AdminAiModelsQueryDto,
} from './dto/admin-ai-models-query.dto.js';

import {
    CreateAdminAiModelDto,
} from './dto/create-admin-ai-model.dto.js';

import {
    UpdateAdminAiModelDto,
} from './dto/update-admin-ai-model.dto.js';

@Injectable()
export class AdminAiModelsService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }

    /**
     * Creates an AI model configuration.
     */
    async create(
        dto: CreateAdminAiModelDto,
    ) {
        if (!['GOOGLE', 'OPENROUTER'].includes(dto.provider)) {
            throw new BadRequestException('Only GOOGLE and OPENROUTER providers are supported');
        }
        const name =
            this.normalizeRequiredString(
                dto.name,
                'Name',
            );

        const modelIdentifier =
            this.normalizeRequiredString(
                dto.modelIdentifier,
                'Model identifier',
            );

        const purpose =
            dto.purpose ??
            'PERFUME_RECOMMENDATION';

        await this.ensureUniqueModel(
            dto.provider,
            modelIdentifier,
            purpose,
        );

        this.validateConfiguration(
            dto.configuration,
        );

        const configuration =
            dto.configuration ===
                undefined
                ? null
                : this.toJsonValue(
                    dto.configuration,
                );

        return this.prisma.db.orm.public.AiModel.create({
            name,

            provider:
                dto.provider,

            modelIdentifier,

            purpose,

            enabled:
                dto.enabled ??
                true,

            priority:
                dto.priority ??
                1,

            configuration,
        });
    }

    /**
     * Retrieves AI models using the provided
     * filtering and pagination parameters.
     */
    async findAll(
        query: AdminAiModelsQueryDto,
    ) {
        let models =
            await this.prisma.db.orm.public.AiModel.all();

        // Legacy provider rows stay in the database but are not selectable:
        // only Google and OpenRouter are supported by PERFUMIA runtime.
        models = models.filter((model) =>
            model.provider === 'GOOGLE' || model.provider === 'OPENROUTER',
        );

        if (query.provider) {
            models =
                models.filter(
                    (model) =>
                        model.provider ===
                        query.provider,
                );
        }

        if (query.purpose) {
            models =
                models.filter(
                    (model) =>
                        model.purpose ===
                        query.purpose,
                );
        }

        if (
            query.status ===
            'enabled'
        ) {
            models =
                models.filter(
                    (model) =>
                        model.enabled,
                );
        }

        if (
            query.status ===
            'disabled'
        ) {
            models =
                models.filter(
                    (model) =>
                        !model.enabled,
                );
        }

        if (query.search) {
            const search =
                query.search
                    .trim()
                    .toLowerCase();

            if (search) {
                models =
                    models.filter(
                        (model) =>
                            model.name
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||
                            model.modelIdentifier
                                .toLowerCase()
                                .includes(
                                    search,
                                ) ||
                            model.provider
                                .toLowerCase()
                                .includes(
                                    search,
                                ),
                    );
            }
        }

        models.sort(
            (a, b) => {
                if (
                    a.priority !==
                    b.priority
                ) {
                    return (
                        a.priority -
                        b.priority
                    );
                }

                return a.name.localeCompare(
                    b.name,
                );
            },
        );

        return this.paginate(
            models,
            query.page,
            query.limit,
        );
    }

    /**
     * Retrieves a specific AI model configuration.
     */
    async findOne(
        id: string,
    ) {
        const model =
            await this.ensureExists(
                id,
            );

        return {
            success: true,
            model,
        };
    }

    /**
     * Updates an existing AI model configuration.
     */
    async update(
        id: string,
        dto: UpdateAdminAiModelDto,
    ) {
        const existing =
            await this.ensureExists(
                id,
            );

        const provider =
            dto.provider ??
            existing.provider;

        if (!['GOOGLE', 'OPENROUTER'].includes(provider)) {
            throw new BadRequestException('Only GOOGLE and OPENROUTER providers are supported');
        }

        const modelIdentifier =
            dto.modelIdentifier !==
                undefined
                ? this.normalizeRequiredString(
                    dto.modelIdentifier,
                    'Model identifier',
                )
                : existing.modelIdentifier;

        const purpose =
            dto.purpose ??
            existing.purpose;

        if (
            provider !==
            existing.provider ||
            modelIdentifier !==
            existing.modelIdentifier ||
            purpose !==
            existing.purpose
        ) {
            await this.ensureUniqueModel(
                provider,
                modelIdentifier,
                purpose,
                id,
            );
        }

        this.validateConfiguration(
            dto.configuration,
        );

        const updateData: {
            name?: string;

            provider?:
            | 'OPENAI'
            | 'OPENROUTER'
            | 'GOOGLE'
            | 'ANTHROPIC'
            | 'OTHER';

            modelIdentifier?: string;

            purpose?:
            | 'PERFUME_RECOMMENDATION'
            | 'TEXT_GENERATION'
            | 'OTHER';

            enabled?: boolean;

            priority?: number;

            configuration?: JsonValue;
        } = {};

        if (
            dto.name !==
            undefined
        ) {
            updateData.name =
                this.normalizeRequiredString(
                    dto.name,
                    'Name',
                );
        }

        if (
            dto.provider !==
            undefined
        ) {
            updateData.provider =
                dto.provider;
        }

        if (
            dto.modelIdentifier !==
            undefined
        ) {
            updateData.modelIdentifier =
                modelIdentifier;
        }

        if (
            dto.purpose !==
            undefined
        ) {
            updateData.purpose =
                dto.purpose;
        }

        if (
            dto.enabled !==
            undefined
        ) {
            updateData.enabled =
                dto.enabled;
        }

        if (
            dto.priority !==
            undefined
        ) {
            updateData.priority =
                dto.priority;
        }

        if (
            dto.configuration !==
            undefined
        ) {
            updateData.configuration =
                this.toJsonValue(
                    dto.configuration,
                );
        }

        if (
            Object.keys(
                updateData,
            ).length ===
            0
        ) {
            throw new BadRequestException(
                'No AI model fields were provided for update',
            );
        }

        const updated =
            await this.prisma.db.orm.public.AiModel
                .where({
                    id,
                })
                .update(
                    updateData,
                );

        if (!updated) {
            throw new NotFoundException(
                'AI model not found',
            );
        }

        return {
            success: true,
            model: updated,
        };
    }

    /**
     * Enables an AI model.
     */
    async enable(
        id: string,
    ) {
        const model = await this.ensureExists(id);
        if (!['GOOGLE', 'OPENROUTER'].includes(model.provider)) {
            throw new BadRequestException('Only GOOGLE and OPENROUTER providers can be enabled');
        }

        const updated =
            await this.prisma.db.orm.public.AiModel
                .where({
                    id,
                })
                .update({
                    enabled: true,
                });

        if (!updated) {
            throw new NotFoundException(
                'AI model not found',
            );
        }

        return {
            success: true,
            model: updated,
        };
    }

    /**
     * Disables an AI model.
     */
    async disable(
        id: string,
    ) {
        await this.ensureExists(
            id,
        );

        const updated =
            await this.prisma.db.orm.public.AiModel
                .where({
                    id,
                })
                .update({
                    enabled: false,
                });

        if (!updated) {
            throw new NotFoundException(
                'AI model not found',
            );
        }

        return {
            success: true,
            model: updated,
        };
    }

    /**
     * Ensures that an AI model exists.
     */
    private async ensureExists(
        id: string,
    ) {
        const model =
            await this.prisma.db.orm.public.AiModel.first({
                id,
            });

        if (!model) {
            throw new NotFoundException(
                'AI model not found',
            );
        }

        return model;
    }

    /**
     * Prevents duplicate provider, model identifier,
     * and purpose combinations.
     */
    private async ensureUniqueModel(
        provider:
            | 'OPENAI'
            | 'OPENROUTER'
            | 'GOOGLE'
            | 'ANTHROPIC'
            | 'OTHER',

        modelIdentifier: string,

        purpose:
            | 'PERFUME_RECOMMENDATION'
            | 'TEXT_GENERATION'
            | 'OTHER',

        excludeId?: string,
    ) {
        const models =
            await this.prisma.db.orm.public.AiModel
                .where({
                    provider,
                })
                .all();

        const duplicate =
            models.find(
                (model) =>
                    model.modelIdentifier ===
                    modelIdentifier &&
                    model.purpose ===
                    purpose &&
                    model.id !==
                    excludeId,
            );

        if (duplicate) {
            throw new ConflictException(
                'An AI model with the same provider, model identifier, and purpose already exists',
            );
        }
    }

    /**
     * Prevents credentials and secret values from
     * being stored in AI model configuration.
     */
    private validateConfiguration(
        configuration?:
            Record<
                string,
                unknown
            >,
    ) {
        if (
            configuration ===
            undefined
        ) {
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

        const containsSecretKey =
            this.containsForbiddenKey(
                configuration,
                forbiddenTerms,
            );

        if (containsSecretKey) {
            throw new BadRequestException(
                'AI model configuration must not contain API keys, tokens, passwords, or other secrets',
            );
        }
    }

    /**
     * Recursively checks configuration keys
     * for potentially secret fields.
     */
    private containsForbiddenKey(
        value: unknown,
        forbiddenTerms: string[],
    ): boolean {
        if (
            value ===
            null ||
            typeof value !==
            'object'
        ) {
            return false;
        }

        if (
            Array.isArray(
                value,
            )
        ) {
            return value.some(
                (item) =>
                    this.containsForbiddenKey(
                        item,
                        forbiddenTerms,
                    ),
            );
        }

        for (
            const [
                key,
                nestedValue,
            ] of Object.entries(
                value as Record<
                    string,
                    unknown
                >,
            )
        ) {
            const normalizedKey =
                key
                    .toLowerCase()
                    .replace(
                        /\s+/g,
                        '',
                    );

            if (
                forbiddenTerms.some(
                    (term) =>
                        normalizedKey.includes(
                            term,
                        ),
                )
            ) {
                return true;
            }

            if (
                this.containsForbiddenKey(
                    nestedValue,
                    forbiddenTerms,
                )
            ) {
                return true;
            }
        }

        return false;
    }

    /**
     * Converts validated configuration data into
     * the JSON value type required by Prisma ORM.
     */
    private toJsonValue(
        value:
            Record<
                string,
                unknown
            >,
    ): JsonValue {
        try {
            return JSON.parse(
                JSON.stringify(
                    value,
                ),
            ) as JsonValue;
        } catch {
            throw new BadRequestException(
                'AI model configuration must contain valid JSON-compatible values',
            );
        }
    }

    /**
     * Normalizes required text fields.
     */
    private normalizeRequiredString(
        value: string,
        fieldName: string,
    ) {
        const normalized =
            value.trim();

        if (!normalized) {
            throw new BadRequestException(
                `${fieldName} cannot be empty`,
            );
        }

        return normalized;
    }

    /**
     * Creates a consistent paginated response.
     */
    private paginate<T>(
        records: T[],
        requestedPage: number,
        limit: number,
    ) {
        const total =
            records.length;

        const totalPages =
            total ===
                0
                ? 0
                : Math.ceil(
                    total /
                    limit,
                );

        const page =
            totalPages ===
                0
                ? 1
                : Math.min(
                    requestedPage,
                    totalPages,
                );

        const start =
            (page - 1) *
            limit;

        return {
            success: true,

            pagination: {
                page,

                limit,

                total,

                totalPages,

                hasNextPage:
                    page <
                    totalPages,

                hasPreviousPage:
                    page >
                    1,
            },

            models:
                records.slice(
                    start,
                    start +
                    limit,
                ),
        };
    }
}