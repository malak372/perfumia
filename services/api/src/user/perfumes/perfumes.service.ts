import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../../storage/storage.service.js';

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
  ) {}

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
   * Returns active perfumes enriched with efficiently aggregated available stock.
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
        const stock =
          stockByPerfume.get(perfume.id) ?? 0;

        return {
          ...this.withImage(perfume),
          availableStock: stock,
          inStock: stock > 0,
        };
      })
      .filter((item: any) => item.inStock);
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
