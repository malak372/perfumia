import { Navigate, Route, Routes } from 'react-router-dom'
import { useEffect, useState, type ReactNode } from 'react'
import { isAdminSession, readSession } from '../shared/auth'
import { ensureFreshSession } from '../shared/api'
import { UserHomePage } from '../user/pages/UserHomePage'
import { UserLoginPage } from '../user/pages/UserLoginPage'
import { UserRegisterPage } from '../user/pages/UserRegisterPage'
import { UserVerifyEmailPage } from '../user/pages/UserVerifyEmailPage'
import { UserForgotPasswordPage } from '../user/pages/UserForgotPasswordPage'
import { UserResetPasswordPage } from '../user/pages/UserResetPasswordPage'
import { UserOrdersPage } from '../user/pages/UserOrdersPage'
import { UserComplaintsPage } from '../user/pages/UserComplaintsPage'
import { UserInvoicesPage } from '../user/pages/UserInvoicesPage'
import { UserSettingsPage } from '../user/pages/UserSettingsPage'
import { UserSecurityPage } from '../user/pages/UserSecurityPage'
import { UserNotificationsPage } from '../user/pages/UserNotificationsPage'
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

function CustomerGuard({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(readSession)
  useEffect(() => {
    const sync = () => setSession(readSession())
    window.addEventListener('perfumia-auth-changed', sync)
    window.addEventListener('storage', sync)
    return () => { window.removeEventListener('perfumia-auth-changed', sync); window.removeEventListener('storage', sync) }
  }, [])
  return session?.user.role === 'USER' ? <>{children}</> : <Navigate to="/login" replace/>
}

function AdminGuard() {
  const [session, setSession] = useState(readSession)
  useEffect(() => {
    const sync = () => setSession(readSession())
    window.addEventListener('perfumia-auth-changed', sync)
    window.addEventListener('storage', sync)
    return () => { window.removeEventListener('perfumia-auth-changed', sync); window.removeEventListener('storage', sync) }
  }, [])
  return session?.user.role === 'ADMIN' ? <AdminLayout/> : <Navigate to="/admin/login" replace/>
}

export default function App() {
  useEffect(() => {
    const refresh = () => { void ensureFreshSession().catch(() => { /* keep session on network errors */ }) }
    refresh()
    const onFocus = () => { if (document.visibilityState === 'visible') refresh() }
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', onFocus)
    return () => { window.removeEventListener('focus', refresh); window.removeEventListener('online', refresh); document.removeEventListener('visibilitychange', onFocus) }
  }, [])
  return <Routes>
    <Route path="/" element={<UserHomePage/>}/>
    <Route path="/login" element={<UserLoginPage/>}/>
    <Route path="/register" element={<UserRegisterPage/>}/>
    <Route path="/verify-email" element={<UserVerifyEmailPage/>}/>
    <Route path="/forgot-password" element={<UserForgotPasswordPage/>}/>
    <Route path="/reset-password" element={<UserResetPasswordPage/>}/>
    <Route path="/my-orders" element={<CustomerGuard><UserOrdersPage/></CustomerGuard>}/>
    <Route path="/invoices" element={<CustomerGuard><UserInvoicesPage/></CustomerGuard>}/>
    <Route path="/complaints" element={<CustomerGuard><UserComplaintsPage/></CustomerGuard>}/>
    <Route path="/settings" element={<CustomerGuard><UserSettingsPage/></CustomerGuard>}/>
    <Route path="/security" element={<CustomerGuard><UserSecurityPage/></CustomerGuard>}/>
    <Route path="/notifications" element={<CustomerGuard><UserNotificationsPage/></CustomerGuard>}/>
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
