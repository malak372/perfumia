import { InvoicesService } from './invoices.service.js';
export declare class InvoicesController {
    private readonly service;
    constructor(service: InvoicesService);
    list(userId: string): Promise<any[]>;
    get(userId: string, id: string): Promise<any>;
}
