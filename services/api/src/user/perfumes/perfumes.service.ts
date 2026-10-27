import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';
import { PerfumeArabicService } from './perfume-arabic.service.js';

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
    private readonly translations: PerfumeArabicService,
  ) {}

  async getArabicDescription(id: string) {
    const perfume = await this.prisma.db.orm.public.Perfume.first({ id, active: true });
    if (!perfume) throw new NotFoundException('Perfume not found');
    const localized = await this.translations.findOne(perfume);
    return { descriptionAr: localized.descriptionAr, source: localized.descriptionAr ? 'STORED' : 'ORIGINAL', translationStale: localized.translationStale };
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
    const [perfumes, bins, arabic] = await Promise.all([
      this.prisma.db.orm.public.Perfume
        .where({ active: true })
        .all(),
      this.prisma.db.orm.public.Bin.all(),
      this.translations.all(),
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
          ...this.translations.attach(this.withImage(perfume), arabic),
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

    // Keep the individual perfume endpoint consistent with the catalog:
    // include the verified persisted Arabic description and staleness flag.
    return {
      ...await this.translations.findOne(this.withImage(perfume)),
      availableStock,
      inStock: availableStock > 0,
    };
  }
}
