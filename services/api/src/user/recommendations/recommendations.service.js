var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { BadRequestException, Injectable, } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';
import { GuestAccessService } from '../guest/guest-access.service.js';
import { AiRecommendationService, } from './ai-recommendation.service.js';
function money(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
}
function normalize(values) {
    return (values ?? [])
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean);
}
let RecommendationsService = class RecommendationsService {
    prisma;
    storage;
    guestAccess;
    ai;
    constructor(prisma, storage, guestAccess, ai) {
        this.prisma = prisma;
        this.storage = storage;
        this.guestAccess = guestAccess;
        this.ai = ai;
    }
    async create(userId, dto) {
        const [perfumes, bins] = await Promise.all([
            this.prisma.db.orm.public.Perfume
                .where({ active: true })
                .all(),
            this.prisma.db.orm.public.Bin.all(),
        ]);
        const stockByPerfume = new Map();
        for (const bin of bins) {
            if (!bin.perfumeId) {
                continue;
            }
            const available = Math.max(0, bin.quantity - bin.reservedQuantity);
            stockByPerfume.set(bin.perfumeId, (stockByPerfume.get(bin.perfumeId) ?? 0) +
                available);
        }
        const candidates = this.buildCandidates(perfumes, stockByPerfume, dto);
        if (!candidates.length) {
            throw new BadRequestException('No in-stock perfumes match the current budget');
        }
        const aiResult = await this.ai.rank({
            age: dto.age,
            recipientGender: dto.recipientGender,
            interests: dto.interests ?? [],
            budget: dto.budget,
            description: dto.description,
            preferredNotes: dto.preferredNotes ?? [],
            fragrancePreferences: dto.fragrancePreferences ?? [],
            intensity: dto.intensity,
            longevity: dto.longevity,
            fragranceStyle: dto.fragranceStyle,
        }, candidates.map((candidate) => this.toAiCandidate(candidate)));
        const finalRecommendations = this.resolveFinalRecommendations(candidates, aiResult);
        const guestCredentials = userId
            ? null
            : this.guestAccess.createCredentials();
        const result = await this.prisma.db.transaction(async (tx) => {
            const preference = await tx.orm.public.GiftPreference.create({
                userId,
                recipientName: dto.recipientName,
                age: dto.age ?? null,
                recipientGender: dto.recipientGender ?? null,
                interests: dto.interests ?? [],
                budget: dto.budget,
                description: dto.description ?? null,
                preferredNotes: dto.preferredNotes ?? [],
                fragrancePreferences: dto.fragrancePreferences ?? [],
                intensity: dto.intensity ?? null,
                longevity: dto.longevity ?? null,
                fragranceStyle: dto.fragranceStyle ?? null,
                guestTokenHash: guestCredentials?.hash ?? null,
                guestTokenExpiresAt: guestCredentials?.expiresAt ?? null,
            });
            const run = await tx.orm.public.RecommendationRun.create({
                preferenceId: preference.id,
                aiModelId: aiResult?.aiModelId ?? null,
                engine: aiResult
                    ? `${aiResult.provider}:${aiResult.modelIdentifier}`
                    : 'PERFUMIA_RULE_BASED_V1',
                engineVersion: aiResult?.engineVersion ?? '1.0.0',
                inputSnapshot: {
                    recipientPreferences: {
                        age: dto.age ?? null,
                        recipientGender: dto.recipientGender ?? null,
                        interests: dto.interests ?? [],
                        budget: dto.budget,
                        description: dto.description ?? null,
                        preferredNotes: dto.preferredNotes ?? [],
                        fragrancePreferences: dto.fragrancePreferences ?? [],
                        intensity: dto.intensity ?? null,
                        longevity: dto.longevity ?? null,
                        fragranceStyle: dto.fragranceStyle ?? null,
                    },
                    candidatePerfumeIds: candidates.map((candidate) => candidate.perfume.id),
                },
            });
            const recommendations = [];
            for (let index = 0; index < finalRecommendations.length; index += 1) {
                const candidate = finalRecommendations[index];
                const item = await tx.orm.public.RecommendationItem.create({
                    runId: run.id,
                    perfumeId: candidate.perfume.id,
                    rank: index + 1,
                    score: candidate.score,
                    reason: candidate.reason,
                });
                recommendations.push({
                    ...item,
                    perfume: {
                        ...candidate.perfume,
                        price: money(candidate.perfume.price),
                        imageUrl: candidate.perfume.imageStoragePath
                            ? this.storage.getPublicUrl('perfume-images', candidate.perfume
                                .imageStoragePath).publicUrl
                            : null,
                        availableStock: candidate.availableStock,
                    },
                });
            }
            return {
                preferenceId: preference.id,
                recommendationRunId: run.id,
                recommendationEngine: aiResult
                    ? {
                        type: 'AI',
                        provider: aiResult.provider,
                        model: aiResult.modelIdentifier,
                    }
                    : {
                        type: 'RULE_BASED',
                        provider: null,
                        model: null,
                    },
                recommendations,
            };
        });
        return {
            ...result,
            ...(guestCredentials
                ? {
                    guestToken: guestCredentials.token,
                    guestTokenExpiresAt: guestCredentials.expiresAt,
                }
                : {}),
        };
    }
    buildCandidates(perfumes, stockByPerfume, dto) {
        const requestedNotes = normalize(dto.preferredNotes);
        const requestedPrefs = normalize(dto.fragrancePreferences);
        const interests = normalize(dto.interests);
        const style = dto.fragranceStyle?.trim().toLowerCase() ?? '';
        const descriptionWords = normalize(dto.description?.split(/[^\p{L}\p{N}]+/u) ?? []);
        return perfumes
            .map((perfume) => {
            const availableStock = stockByPerfume.get(perfume.id) ?? 0;
            const price = money(perfume.price);
            if (availableStock <= 0 ||
                price > dto.budget) {
                return null;
            }
            const notes = normalize(perfume.notes);
            const tags = normalize(perfume.tags);
            const family = perfume.fragranceFamily
                ?.trim()
                .toLowerCase() ?? '';
            const perfumeDescriptionWords = normalize(perfume.description?.split(/[^\p{L}\p{N}]+/u) ?? []);
            const searchable = new Set([
                ...notes,
                ...tags,
                family,
                ...perfumeDescriptionWords,
            ]);
            let score = 0;
            const reasons = [];
            const noteMatches = requestedNotes.filter((note) => searchable.has(note));
            if (noteMatches.length) {
                score += noteMatches.length * 20;
                reasons.push(`Matches preferred notes: ${noteMatches.join(', ')}`);
            }
            const prefMatches = requestedPrefs.filter((preference) => searchable.has(preference));
            if (prefMatches.length) {
                score += prefMatches.length * 15;
                reasons.push(`Matches fragrance preferences: ${prefMatches.join(', ')}`);
            }
            const interestMatches = interests.filter((interest) => searchable.has(interest));
            if (interestMatches.length) {
                score += Math.min(interestMatches.length * 5, 15);
            }
            if (style &&
                (tags.includes(style) ||
                    family.includes(style))) {
                score += 18;
                reasons.push(`Fits the ${dto.fragranceStyle} style`);
            }
            if (dto.intensity &&
                perfume.intensity === dto.intensity) {
                score += 12;
                reasons.push('Matches preferred intensity');
            }
            if (dto.longevity &&
                perfume.longevity === dto.longevity) {
                score += 12;
                reasons.push('Matches preferred longevity');
            }
            const descriptionMatches = descriptionWords.filter((word) => searchable.has(word));
            score += Math.min(descriptionMatches.length * 4, 16);
            const budgetFit = dto.budget > 0
                ? 1 -
                    Math.abs(dto.budget - price) /
                        dto.budget
                : 0;
            score += Math.max(0, budgetFit) * 10;
            score += Math.min(availableStock, 5);
            if (!reasons.length) {
                reasons.push('Fits the budget and is currently available');
            }
            return {
                perfume,
                availableStock,
                ruleScore: score,
                ruleReason: reasons.join('. '),
            };
        })
            .filter((candidate) => candidate !== null)
            .sort((a, b) => b.ruleScore - a.ruleScore);
    }
    toAiCandidate(candidate) {
        return {
            id: candidate.perfume.id,
            name: candidate.perfume.name,
            brand: candidate.perfume.brand,
            price: money(candidate.perfume.price),
            fragranceFamily: candidate.perfume.fragranceFamily,
            notes: candidate.perfume.notes ?? [],
            tags: candidate.perfume.tags ?? [],
            intensity: candidate.perfume.intensity ?? null,
            longevity: candidate.perfume.longevity ?? null,
            description: candidate.perfume.description ?? null,
            availableStock: candidate.availableStock,
            ruleScore: candidate.ruleScore,
        };
    }
    resolveFinalRecommendations(candidates, aiResult) {
        if (!aiResult) {
            return candidates.slice(0, 3).map((candidate) => ({
                ...candidate,
                score: candidate.ruleScore,
                reason: candidate.ruleReason,
            }));
        }
        const byId = new Map(candidates.map((candidate) => [
            candidate.perfume.id,
            candidate,
        ]));
        const used = new Set();
        const final = [];
        for (const selection of aiResult.selections) {
            const candidate = byId.get(selection.perfumeId);
            if (!candidate || used.has(selection.perfumeId)) {
                continue;
            }
            used.add(selection.perfumeId);
            final.push({
                ...candidate,
                score: selection.score,
                reason: selection.reason,
            });
            if (final.length === 3) {
                return final;
            }
        }
        for (const candidate of candidates) {
            if (used.has(candidate.perfume.id)) {
                continue;
            }
            used.add(candidate.perfume.id);
            final.push({
                ...candidate,
                score: candidate.ruleScore,
                reason: candidate.ruleReason,
            });
            if (final.length === 3) {
                break;
            }
        }
        return final;
    }
};
RecommendationsService = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService,
        StorageService,
        GuestAccessService,
        AiRecommendationService])
], RecommendationsService);
export { RecommendationsService };
//# sourceMappingURL=recommendations.service.js.map