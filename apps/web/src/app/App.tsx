import { Navigate, Route, Routes } from 'react-router-dom'
import { isAdminSession } from '../shared/auth'
import { UserHomePage } from '../user/pages/UserHomePage'
import { UserLoginPage } from '../user/pages/UserLoginPage'
import { AdminLoginPage } from '../admin/pages/AdminLoginPage'
import { AdminLayout } from '../admin/components/AdminLayout'
import { AdminDashboardPage } from '../admin/pages/AdminDashboardPage'
import { AdminPerfumesPage } from '../admin/pages/AdminPerfumesPage'

function AdminGuard(){return isAdminSession()?<AdminLayout/>:<Navigate to="/admin/login" replace/>}

export default function App(){return <Routes><Route path="/" element={<UserHomePage/>}/><Route path="/login" element={<UserLoginPage/>}/><Route path="/admin/login" element={isAdminSession()?<Navigate to="/admin" replace/>:<AdminLoginPage/>}/><Route path="/admin" element={<AdminGuard/>}><Route index element={<AdminDashboardPage/>}/><Route path="perfumes" element={<AdminPerfumesPage/>}/></Route><Route path="*" element={<Navigate to="/" replace/>}/></Routes>}
