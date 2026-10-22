import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module.js';
import { PersonalizationModule } from '../personalization/personalization.module.js';
import { PerfumeArabicModule } from './perfume-arabic.module.js';
import { PerfumesController } from './perfumes.controller.js';
import { PerfumesService } from './perfumes.service.js';

/**
 * Registers the public perfume catalog controller and service.
 *
 * @author Malak
 */
@Module({ imports: [StorageModule, PersonalizationModule, PerfumeArabicModule], controllers: [PerfumesController], providers: [PerfumesService] })
export class PerfumesModule {}
