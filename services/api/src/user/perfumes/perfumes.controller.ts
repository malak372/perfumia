import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator.js';
import { PerfumesService } from './perfumes.service.js';

/**
 * Provides public perfume catalog endpoints for browsing active perfumes and stock status.
 *
 * Base route:
 * /user/perfumes
 *
 * @author Malak
 */
@ApiTags('User Perfumes')
@Public()
@Controller('user/perfumes')
export class PerfumesController {
  constructor(private readonly service: PerfumesService) {}

  /**
   * Returns all active perfumes, including out-of-stock perfumes marked with inStock=false.
   *
   * GET /user/perfumes
   */
  @Get()
  list() { return this.service.list(); }

  /**
   * Returns details and current availability for a specific active perfume.
   *
   * GET /user/perfumes/:id
   */
  @Get(':id')
  getById(@Param('id') id: string) { return this.service.getById(id); }
}
