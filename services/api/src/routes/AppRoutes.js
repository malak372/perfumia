import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from '../layouts/AdminLayout';
import { AuthLayout } from '../layouts/AuthLayout';
import { AiModelsPage } from '../pages/AiModelsPage';
import { BinsPage } from '../pages/BinsPage';
import { ContactMessagesPage } from '../pages/ContactMessagesPage';
import { DashboardPage } from '../pages/DashboardPage';
import { HardwareJobsPage } from '../pages/HardwareJobsPage';
import { InventoryPage } from '../pages/InventoryPage';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { OrdersPage } from '../pages/OrdersPage';
import { PaymentsPage } from '../pages/PaymentsPage';
import { PerfumesPage } from '../pages/PerfumesPage';
import { QrCodesPage } from '../pages/QrCodesPage';
import { SupportTicketsPage } from '../pages/SupportTicketsPage';
import { SystemSettingsPage } from '../pages/SystemSettingsPage';
import { UsersPage } from '../pages/UsersPage';
import { ProtectedRoute } from './ProtectedRoute';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<DashboardPage />} />
          <Route path="/admin/users" element={<UsersPage />} />
          <Route path="/admin/perfumes" element={<PerfumesPage />} />
          <Route path="/admin/inventory" element={<InventoryPage />} />
          <Route path="/admin/bins" element={<BinsPage />} />
          <Route path="/admin/orders" element={<OrdersPage />} />
          <Route path="/admin/payments" element={<PaymentsPage />} />
          <Route path="/admin/qr-codes" element={<QrCodesPage />} />
          <Route path="/admin/hardware-jobs" element={<HardwareJobsPage />} />
          <Route path="/admin/ai-models" element={<AiModelsPage />} />
          <Route path="/admin/support-tickets" element={<SupportTicketsPage />} />
          <Route path="/admin/contact-messages" element={<ContactMessagesPage />} />
          <Route path="/admin/system-settings" element={<SystemSettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
