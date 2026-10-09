import { Navigate, Route, Routes } from 'react-router-dom'
import { isAdminSession } from '../shared/auth'
import { UserHomePage } from '../user/pages/UserHomePage'
import { UserLoginPage } from '../user/pages/UserLoginPage'
import { UserRegisterPage } from '../user/pages/UserRegisterPage'
import { UserVerifyEmailPage } from '../user/pages/UserVerifyEmailPage'
import { UserForgotPasswordPage } from '../user/pages/UserForgotPasswordPage'
import { UserResetPasswordPage } from '../user/pages/UserResetPasswordPage'
import { UserOrdersPage } from '../user/pages/UserOrdersPage'
import { GiftPage, GiftOpenedPage } from '../user/pages/GiftPage'
import { AdminLoginPage } from '../admin/pages/AdminLoginPage'
import { AdminLayout } from '../admin/components/AdminLayout'
import { AdminDashboardPage } from '../admin/pages/AdminDashboardPage'
import { AdminPerfumesPage } from '../admin/pages/AdminPerfumesPage'
import { UsersPage } from '../admin/legacy/pages/UsersPage'
import { InventoryPage } from '../admin/legacy/pages/InventoryPage'
import { BinsPage } from '../admin/legacy/pages/BinsPage'
import { OrdersPage } from '../admin/legacy/pages/OrdersPage'
import { PaymentsPage } from '../admin/legacy/pages/PaymentsPage'
import { QrCodesPage } from '../admin/legacy/pages/QrCodesPage'
import { HardwareJobsPage } from '../admin/legacy/pages/HardwareJobsPage'
import { AiModelsPage } from '../admin/legacy/pages/AiModelsPage'
import { SupportTicketsPage } from '../admin/legacy/pages/SupportTicketsPage'
import { ContactMessagesPage } from '../admin/legacy/pages/ContactMessagesPage'
import { SystemSettingsPage } from '../admin/legacy/pages/SystemSettingsPage'

function AdminGuard() {return isAdminSession() ? <AdminLayout/> : <Navigate to="/admin/login" replace/>}

export default function App() {
  return <Routes>
    <Route path="/" element={<UserHomePage/>}/>
    <Route path="/login" element={<UserLoginPage/>}/>
    <Route path="/register" element={<UserRegisterPage/>}/>
    <Route path="/verify-email" element={<UserVerifyEmailPage/>}/>
    <Route path="/forgot-password" element={<UserForgotPasswordPage/>}/>
    <Route path="/reset-password" element={<UserResetPasswordPage/>}/>
    <Route path="/my-orders" element={<UserOrdersPage/>}/>
    <Route path="/gift/:token" element={<GiftPage/>}/>
    <Route path="/gift/:token/open" element={<GiftOpenedPage/>}/>
    <Route path="/contact" element={<Navigate to="/#contact" replace/>}/>
    <Route path="/admin/login" element={isAdminSession() ? <Navigate to="/admin" replace/> : <AdminLoginPage/>}/>
    <Route path="/admin" element={<AdminGuard/>}>
      <Route index element={<AdminDashboardPage/>}/>
      <Route path="perfumes" element={<AdminPerfumesPage/>}/>
      <Route path="users" element={<UsersPage/>}/>
      <Route path="inventory" element={<InventoryPage/>}/>
      <Route path="bins" element={<BinsPage/>}/>
      <Route path="orders" element={<OrdersPage/>}/>
      <Route path="payments" element={<PaymentsPage/>}/>
      <Route path="qr-codes" element={<QrCodesPage/>}/>
      <Route path="hardware-jobs" element={<HardwareJobsPage/>}/>
      <Route path="ai-models" element={<AiModelsPage/>}/>
      <Route path="support-tickets" element={<SupportTicketsPage/>}/>
      <Route path="contact-messages" element={<ContactMessagesPage/>}/>
      <Route path="system-settings" element={<SystemSettingsPage/>}/>
    </Route>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes>
}
