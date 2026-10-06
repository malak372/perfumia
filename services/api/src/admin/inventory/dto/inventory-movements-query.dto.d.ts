export declare class InventoryMovementsQueryDto {
    type?: 'RESTOCK' | 'RESERVE' | 'RELEASE' | 'PICK' | 'ADJUSTMENT';
    binId?: string;
    perfumeId?: string;
    page: number;
    limit: number;
}
