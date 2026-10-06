import { AdminDashboardService } from './admin-dashboard.service.js';
export declare class AdminDashboardController {
    private readonly dashboardService;
    constructor(dashboardService: AdminDashboardService);
    getDashboard(): Promise<{
        success: boolean;
        statistics: {
            users: {
                total: number;
                active: number;
                deleted: number;
            };
            perfumes: {
                total: number;
                active: number;
                inactive: number;
            };
            inventory: {
                bins: number;
                totalQuantity: number;
                totalReservedQuantity: number;
            };
            orders: {
                total: number;
                processing: number;
                completed: number;
                failed: number;
                cancelled: number;
            };
            payments: {
                total: number;
                paid: number;
                pending: number;
                failed: number;
                refunded: number;
            };
            hardware: {
                totalJobs: number;
                active: number;
                errors: number;
            };
            support: {
                totalTickets: number;
                openTickets: number;
                newContactMessages: number;
            };
        };
    }>;
}
