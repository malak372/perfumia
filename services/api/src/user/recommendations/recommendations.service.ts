import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';
import { GuestAccessService } from '../guest/guest-access.service.js';
import {
  AiRecommendationService,
  type AiPerfumeCandidate,
  type AiRecommendationResult,
} from './ai-recommendation.service.js';
import { CreateRecommendationDto } from './dto/create-recommendation.dto.js';

/**
 * Safely converts a database numeric value into a finite JavaScript number.
 *
 * @author Malak
 */
function money(value: unknown): number {
  const n = Number(value as any);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Normalizes free-text values for deterministic recommendation matching.
 *
 * @author Malak
 */
function normalize(
  values: readonly string[] | undefined,
): string[] {
  return (values ?? [])
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Internal perfume candidate enriched with deterministic rule scoring.
 *
 * @author Malak
 */
interface RankedCandidate {
  perfume: any;
  availableStock: number;
  ruleScore: number;
  ruleReason: string;
}

/**
 * Builds eligible perfume candidates, requests AI ranking, applies deterministic fallback scoring, persists recommendation history, and returns the top matches.
 *
 * @author Malak
 */
@Injectable()
export class RecommendationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly guestAccess: GuestAccessService,
    private readonly ai: AiRecommendationService,
  ) {}

  /**
   * Creates the recommendation preference record, builds eligible candidates, applies AI ranking or fallback scoring, and persists the top recommendations.
   */
  async create(
    userId: string | null,
    dto: CreateRecommendationDto,
  ) {
    const [perfumes, bins] = await Promise.all([
      this.prisma.db.orm.public.Perfume
        .where({ active: true })
        .all(),
      this.prisma.db.orm.public.Bin.all(),
    ]);

    const stockByPerfume = new Map<string, number>();

    for (const bin of bins) {
      if (!bin.perfumeId) {
        continue;
      }

      const available = Math.max(
        0,
        bin.quantity - bin.reservedQuantity,
      );

      stockByPerfume.set(
        bin.perfumeId,
        (stockByPerfume.get(bin.perfumeId) ?? 0) +
          available,
      );
    }

    const candidates = this.buildCandidates(
      perfumes,
      stockByPerfume,
      dto,
    );

    if (!candidates.length) {
      throw new BadRequestException(
        'No in-stock perfumes match the current budget',
      );
    }

    // External AI is called BEFORE the database transaction so a slow
    // provider never holds database locks open.
    const aiResult = await this.ai.rank(
      {
        age: dto.age,
        recipientGender: dto.recipientGender,
        interests: dto.interests ?? [],
        budget: dto.budget,
        description: dto.description,
        preferredNotes: dto.preferredNotes ?? [],
        fragrancePreferences:
          dto.fragrancePreferences ?? [],
        intensity: dto.intensity,
        longevity: dto.longevity,
        fragranceStyle: dto.fragranceStyle,
      },
      candidates.map((candidate) =>
        this.toAiCandidate(candidate),
      ),
    );

    const finalRecommendations =
      this.resolveFinalRecommendations(
        candidates,
        aiResult,
      );

    const guestCredentials = userId
      ? null
      : this.guestAccess.createCredentials();

    const result =
      await this.prisma.db.transaction(async (tx) => {
        const preference =
          await tx.orm.public.GiftPreference.create({
            userId,
            recipientName: dto.recipientName,
            age: dto.age ?? null,
            recipientGender:
              dto.recipientGender ?? null,
            interests: dto.interests ?? [],
            budget: dto.budget as any,
            description: dto.description ?? null,
            preferredNotes: dto.preferredNotes ?? [],
            fragrancePreferences:
              dto.fragrancePreferences ?? [],
            intensity: dto.intensity ?? null,
            longevity: dto.longevity ?? null,
            fragranceStyle:
              dto.fragranceStyle ?? null,
            guestTokenHash:
              guestCredentials?.hash ?? null,
            guestTokenExpiresAt:
              guestCredentials?.expiresAt ?? null,
          });

        const run =
          await tx.orm.public.RecommendationRun.create({
            preferenceId: preference.id,
            aiModelId: aiResult?.aiModelId ?? null,
            engine: aiResult
              ? `${aiResult.provider}:${aiResult.modelIdentifier}`
              : 'PERFUMIA_RULE_BASED_V1',
            engineVersion:
              aiResult?.engineVersion ?? '1.0.0',
            inputSnapshot: {
              recipientPreferences: {
                age: dto.age ?? null,
                recipientGender:
                  dto.recipientGender ?? null,
                interests: dto.interests ?? [],
                budget: dto.budget,
                description:
                  dto.description ?? null,
                preferredNotes:
                  dto.preferredNotes ?? [],
                fragrancePreferences:
                  dto.fragrancePreferences ?? [],
                intensity: dto.intensity ?? null,
                longevity: dto.longevity ?? null,
                fragranceStyle:
                  dto.fragranceStyle ?? null,
              },
              candidatePerfumeIds:
                candidates.map(
                  (candidate) => candidate.perfume.id,
                ),
            } as any,
          });

        const recommendations: any[] = [];

        for (
          let index = 0;
          index < finalRecommendations.length;
          index += 1
        ) {
          const candidate =
            finalRecommendations[index]!;

          const item =
            await tx.orm.public.RecommendationItem.create({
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
              imageUrl:
                candidate.perfume.imageStoragePath
                  ? this.storage.getPublicUrl(
                      'perfume-images',
                      candidate.perfume
                        .imageStoragePath,
                    ).publicUrl
                  : null,
              availableStock:
                candidate.availableStock,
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
          eligibleCount: candidates.length,
          requestedCount: 3,
        };
      });

    return {
      ...result,
      ...(guestCredentials
        ? {
            guestToken: guestCredentials.token,
            guestTokenExpiresAt:
              guestCredentials.expiresAt,
          }
        : {}),
    };
  }

  /**
   * Builds server-approved perfume candidates using active status, available inventory, budget, and deterministic match scoring.
   */
  private buildCandidates(
    perfumes: any[],
    stockByPerfume: Map<string, number>,
    dto: CreateRecommendationDto,
  ): RankedCandidate[] {
    const requestedNotes = normalize(
      dto.preferredNotes,
    );
    const requestedPrefs = normalize(
      dto.fragrancePreferences,
    );
    const interests = normalize(dto.interests);
    const style =
      dto.fragranceStyle?.trim().toLowerCase() ?? '';
    const descriptionWords = normalize(
      dto.description?.split(/[^\p{L}\p{N}]+/u) ?? [],
    );

    return perfumes
      .map((perfume: any) => {
        const availableStock =
          stockByPerfume.get(perfume.id) ?? 0;
        const price = money(perfume.price);

        if (
          availableStock <= 0 ||
          price > dto.budget
        ) {
          return null;
        }

        const notes = normalize(perfume.notes);
        const tags = normalize(perfume.tags);
        const family =
          perfume.fragranceFamily
            ?.trim()
            .toLowerCase() ?? '';
        const perfumeDescriptionWords = normalize(
          perfume.description?.split(
            /[^\p{L}\p{N}]+/u,
          ) ?? [],
        );
        const searchable = new Set([
          ...notes,
          ...tags,
          family,
          ...perfumeDescriptionWords,
        ]);

        let score = 0;
        const reasons: string[] = [];

        const noteMatches = requestedNotes.filter(
          (note) => searchable.has(note),
        );

        if (noteMatches.length) {
          score += noteMatches.length * 20;
          reasons.push(
            `Matches preferred notes: ${noteMatches.join(', ')}`,
          );
        }

        const prefMatches = requestedPrefs.filter(
          (preference) =>
            searchable.has(preference),
        );

        if (prefMatches.length) {
          score += prefMatches.length * 15;
          reasons.push(
            `Matches fragrance preferences: ${prefMatches.join(', ')}`,
          );
        }

        const interestMatches = interests.filter(
          (interest) => searchable.has(interest),
        );

        if (interestMatches.length) {
          score += Math.min(
            interestMatches.length * 5,
            15,
          );
        }

        if (
          style &&
          (tags.includes(style) ||
            family.includes(style))
        ) {
          score += 18;
          reasons.push(
            `Fits the ${dto.fragranceStyle} style`,
          );
        }

        if (
          dto.intensity &&
          perfume.intensity === dto.intensity
        ) {
          score += 12;
          reasons.push(
            'Matches preferred intensity',
          );
        }

        if (
          dto.longevity &&
          perfume.longevity === dto.longevity
        ) {
          score += 12;
          reasons.push(
            'Matches preferred longevity',
          );
        }

        const descriptionMatches =
          descriptionWords.filter((word) =>
            searchable.has(word),
          );

        score += Math.min(
          descriptionMatches.length * 4,
          16,
        );

        const budgetFit =
          dto.budget > 0
            ? 1 -
              Math.abs(dto.budget - price) /
                dto.budget
            : 0;

        score += Math.max(0, budgetFit) * 10;
        score += Math.min(availableStock, 5);

        if (!reasons.length) {
          reasons.push(
            'Fits the budget and is currently available',
          );
        }

        return {
          perfume,
          availableStock,
          ruleScore: score,
          ruleReason: reasons.join('. '),
        } satisfies RankedCandidate;
      })
      .filter(
        (candidate): candidate is RankedCandidate =>
          candidate !== null,
      )
      .sort(
        (a, b) => b.ruleScore - a.ruleScore,
      );
  }

  /**
   * Converts an internal ranked perfume candidate into the privacy-safe AI provider shape.
   */
  private toAiCandidate(
    candidate: RankedCandidate,
  ): AiPerfumeCandidate {
    return {
      id: candidate.perfume.id,
      name: candidate.perfume.name,
      brand: candidate.perfume.brand,
      price: money(candidate.perfume.price),
      fragranceFamily:
        candidate.perfume.fragranceFamily,
      notes: candidate.perfume.notes ?? [],
      tags: candidate.perfume.tags ?? [],
      intensity:
        candidate.perfume.intensity ?? null,
      longevity:
        candidate.perfume.longevity ?? null,
      description:
        candidate.perfume.description ?? null,
      availableStock: candidate.availableStock,
      ruleScore: candidate.ruleScore,
    };
  }

  /**
   * Combines validated AI selections with deterministic fallback candidates to produce up to three unique recommendations.
   */
  private resolveFinalRecommendations(
    candidates: RankedCandidate[],
    aiResult: AiRecommendationResult | null,
  ): Array<
    RankedCandidate & {
      score: number;
      reason: string;
    }
  > {
    if (!aiResult) {
      return candidates.slice(0, 3).map(
        (candidate) => ({
          ...candidate,
          score: candidate.ruleScore,
          reason: candidate.ruleReason,
        }),
      );
    }

    const byId = new Map(
      candidates.map((candidate) => [
        candidate.perfume.id,
        candidate,
      ]),
    );
    const used = new Set<string>();
    const final: Array<
      RankedCandidate & {
        score: number;
        reason: string;
      }
    > = [];

    for (const selection of aiResult.selections) {
      const candidate = byId.get(
        selection.perfumeId,
      );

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

    // If the provider returned fewer than three valid items,
    // fill the remaining slots deterministically instead of failing UX.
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
}
