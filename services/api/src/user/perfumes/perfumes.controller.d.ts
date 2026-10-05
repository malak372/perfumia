import { PerfumesService } from './perfumes.service.js';
export declare class PerfumesController {
    private readonly service;
    constructor(service: PerfumesService);
    list(): Promise<any[]>;
    getById(id: string): Promise<any>;
}
