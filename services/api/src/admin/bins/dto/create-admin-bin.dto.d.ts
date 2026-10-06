export declare class CreateAdminBinDto {
    code: string;
    row: number;
    column: number;
    markerType?: 'ARUCO' | 'QR';
    markerValue: string;
    markerImagePath?: string;
    capacity?: number;
    perfumeId?: string;
}
