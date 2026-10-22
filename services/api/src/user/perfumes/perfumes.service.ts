import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';
import { GiftMessageAiService } from '../personalization/gift-message-ai.service.js';

/**
 * Provides perfume catalog queries enriched with inventory availability and storage-backed image URLs.
 *
 * @author Malak
 */
@Injectable()
export class PerfumesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly translations: GiftMessageAiService,
  ) {}

  private readonly arabicCache = new Map<string, { until: number; translation: string | null; source: string }>();

  async getArabicDescription(id: string) {
    const perfume = await this.prisma.db.orm.public.Perfume.first({ id, active: true });
    if (!perfume) throw new NotFoundException('Perfume not found');
    const original = String(perfume.description || '').trim();
    if (!original) return { descriptionAr: null, source: 'ORIGINAL' };
    const key = `${id}:${original}`;
    const cached = this.arabicCache.get(key);
    if (cached && cached.until > Date.now()) return { descriptionAr: cached.translation, source: cached.source };
    const translated = await this.translations.translatePerfumeDescription(original);
    if (this.arabicCache.size >= 128) this.arabicCache.delete(this.arabicCache.keys().next().value!);
    this.arabicCache.set(key, { until: Date.now() + 60*60*1000, translation: translated.descriptionAr, source: translated.source });
    return { descriptionAr: translated.descriptionAr, source: translated.source };
  }

  /**
   * Resolves a perfume image path into the URL returned to clients.
   */
  private withImage(perfume: any) {
    return {
      ...perfume,
      imageUrl: perfume.imageStoragePath
        ? this.storage.getPublicUrl(
            'perfume-images',
            perfume.imageStoragePath,
          ).publicUrl
        : null,
    };
  }

  /**
   * Returns every active perfume, including those awaiting bin assignment or restocking.
   * Inventory flags remain accurate so recommendations/orders can require stock.
   */
  async list() {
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

    return perfumes
      .map((perfume: any) => {
        const stock = stockByPerfume.get(perfume.id) ?? 0;

        return {
          ...this.withImage(perfume),
          availableStock: stock,
          inStock: stock > 0,
        };
      })
      // Display purchasable fragrances first, followed by out-of-stock items.
      // Do not hide active perfumes whose physical bins have not been filled.
      .sort((a: any, b: any) =>
        Number(b.inStock) - Number(a.inStock) ||
        String(a.name).localeCompare(String(b.name)),
      );
  }

  /**
   * Returns one active perfume with current inventory availability.
   */
  async getById(id: string) {
    const perfume =
      await this.prisma.db.orm.public.Perfume.first({
        id,
        active: true,
      });

    if (!perfume) {
      throw new NotFoundException(
        'Perfume not found',
      );
    }

    const bins =
      await this.prisma.db.orm.public.Bin
        .where({ perfumeId: id })
        .all();

    const availableStock = bins.reduce(
      (sum: number, bin: any) =>
        sum +
        Math.max(
          0,
          bin.quantity - bin.reservedQuantity,
        ),
      0,
    );

    return {
      ...this.withImage(perfume),
      availableStock,
      inStock: availableStock > 0,
    };
  }
}
