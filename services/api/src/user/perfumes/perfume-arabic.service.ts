import { Injectable, ServiceUnavailableException, BadRequestException, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service.js';
import { GiftMessageAiService } from '../personalization/gift-message-ai.service.js';

/** Persist only verified translations of the current admin description.
 * This uses a separate table so existing generated Prisma ORM contracts remain unchanged.
 * Run the accompanying SQL migration before deploying the updated API.
 */
@Injectable()
export class PerfumeArabicService {
  constructor(private readonly prisma: PrismaService, private readonly ai: GiftMessageAiService) {}

  private hash(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  async all(): Promise<Map<string, { descriptionAr: string; sourceHash: string }>> {
    const plan = this.prisma.db.raw.sql`
      SELECT "perfumeId"::text AS "perfumeId", "descriptionAr", "sourceHash"
      FROM "perfumeArabicTranslation"
    `.returnsRow({ perfumeId: 'pg/text@1', descriptionAr: 'pg/text@1', sourceHash: 'pg/text@1' }).build();
    const rows = await this.prisma.db.runtime().query(plan);
    return new Map(rows.map(row => [row.perfumeId, { descriptionAr: row.descriptionAr, sourceHash: row.sourceHash }]));
  }

  attach<T extends { id: string; description?: string | null }>(
    perfume: T, translations: Map<string, { descriptionAr: string; sourceHash: string }>,
  ): T & { descriptionAr: string | null; translationStale: boolean } {
    const stored = translations.get(perfume.id);
    const current = String(perfume.description || '').trim();
    const fresh = Boolean(stored && current && stored.sourceHash === this.hash(current));
    return { ...perfume, descriptionAr: fresh ? stored!.descriptionAr : null,
      translationStale: Boolean(stored && !fresh) };
  }

  async findOne(perfume: { id: string; description?: string | null }) {
    return this.attach(perfume, await this.all());
  }

  async generate(id: string) {
    const perfume = await this.prisma.db.orm.public.Perfume.first({ id });
    if (!perfume) throw new NotFoundException('Perfume not found');
    const description = String(perfume.description || '').trim();
    if (!description) throw new BadRequestException('Save the English description first.');
    if (description.length > 2400) throw new BadRequestException('Translate descriptions of at most 2400 characters.');

    const translated = await this.ai.translatePerfumeDescription(description);
    if (!translated.descriptionAr || translated.source !== 'AI') {
      throw new ServiceUnavailableException('The selected Google/OpenRouter model could not translate. Please retry; the English description is unchanged.');
    }
    // Re-read to avoid storing an obsolete translation if the admin edited while AI ran.
    const latest = await this.prisma.db.orm.public.Perfume.first({ id });
    if (String(latest?.description || '').trim() !== description) {
      throw new BadRequestException('Description changed during translation. Generate it again.');
    }
    const sourceHash = this.hash(description);
    const value = translated.descriptionAr.trim();
    const plan = this.prisma.db.raw.sql`
      INSERT INTO "perfumeArabicTranslation" ("perfumeId", "descriptionAr", "sourceHash", "updatedAt")
      VALUES (CAST(${id} AS uuid), ${value}, ${sourceHash}, NOW())
      ON CONFLICT ("perfumeId") DO UPDATE SET
        "descriptionAr" = EXCLUDED."descriptionAr",
        "sourceHash" = EXCLUDED."sourceHash",
        "updatedAt" = NOW()
    `.affectedCount().build();
    await this.prisma.db.runtime().execute(plan);
    return { success: true, descriptionAr: value, translationStale: false, source: 'AI', provider: translated.provider };
  }
}
