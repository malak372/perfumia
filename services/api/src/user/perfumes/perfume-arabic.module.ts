import { Module } from '@nestjs/common';
import { PersonalizationModule } from '../personalization/personalization.module.js';
import { PerfumeArabicService } from './perfume-arabic.service.js';

@Module({ imports: [PersonalizationModule], providers: [PerfumeArabicService], exports: [PerfumeArabicService] })
export class PerfumeArabicModule {}
