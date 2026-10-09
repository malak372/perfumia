import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { clearSession, readSession } from '../../shared/auth'
import { LogOut } from '../../shared/Icons'
import { LegacyIcon, type IconName } from '../legacy/icons'
import '../legacy/legacy.css'
import '../admin-navigation-fix.css'

const sections: {label: string; path: string; icon: IconName; end?: boolean}[] = [
  {label: 'Dashboard', path: '/admin', icon: 'Gauge', end: true},
  {label: 'Perfumes', path: '/admin/perfumes', icon: 'Sparkles'},
  {label: 'Users', path: '/admin/users', icon: 'Users'},
  {label: 'Inventory', path: '/admin/inventory', icon: 'Warehouse'},
  {label: 'Storage Bins', path: '/admin/bins', icon: 'Boxes'},
  {label: 'Orders', path: '/admin/orders', icon: 'ShoppingBag'},
  {label: 'Payments', path: '/admin/payments', icon: 'CircleDollarSign'},
  {label: 'QR Codes', path: '/admin/qr-codes', icon: 'QrCode'},
  {label: 'Hardware Jobs', path: '/admin/hardware-jobs', icon: 'PackageSearch'},
  {label: 'AI Models', path: '/admin/ai-models', icon: 'BrainCircuit'},
  {label: 'Support Tickets', path: '/admin/support-tickets', icon: 'Headphones'},
  {label: 'Contact Messages', path: '/admin/contact-messages', icon: 'Mail'},
  {label: 'System Settings', path: '/admin/system-settings', icon: 'Settings'},
]

export function AdminLayout() {
  const navigate = useNavigate()
  const session = readSession()
  function signOut() { clearSession(); navigate('/admin/login', {replace: true}) }
  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <a className="admin-brand" href="/"><span>P</span><div><strong>PERFUMIA</strong><small>ADMIN CONSOLE</small></div></a>
      <nav aria-label="Admin navigation">
        {sections.map(s => <NavLink key={s.path} end={s.end} to={s.path}><LegacyIcon name={s.icon} /> {s.label}</NavLink>)}
      </nav>
      <div className="admin-sidebar-bottom">
        <div className="admin-user-card"><span>{(session?.user?.name || session?.user?.email || 'A').slice(0,1).toUpperCase()}</span><div><strong>{session?.user?.name || 'Administrator'}</strong><small>{session?.user?.email}</small></div></div>
        <button type="button" onClick={signOut}><LogOut /> Sign out</button><a href="/">← Back to storefront</a>
      </div>
    </aside>
    <main className="admin-workspace"><Outlet /></main>
  </div>
}
