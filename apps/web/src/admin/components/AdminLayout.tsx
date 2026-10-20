
import { Link, NavLink, Outlet } from 'react-router-dom'
import { clearSession, readSession } from '../../shared/auth'
import { LogOut } from '../../shared/Icons'
import { LegacyIcon, type IconName } from '../legacy/icons'
import '../legacy/legacy.css'
import '../admin-navigation-fix.css'
import '../perfumia-luxe.css'
import '../perfumia-identities.css'
import '../rose-atelier-2026.css'

const sections: { label: string; path: string; icon: IconName; end?: boolean }[] = [
  { label: 'Dashboard', path: '/admin', icon: 'Gauge', end: true },
  { label: 'Perfumes', path: '/admin/perfumes', icon: 'Sparkles' },
  { label: 'Users', path: '/admin/users', icon: 'Users' },
  { label: 'Inventory', path: '/admin/inventory', icon: 'Warehouse' },
  { label: 'Storage Bins', path: '/admin/bins', icon: 'Boxes' },
  { label: 'Orders', path: '/admin/orders', icon: 'ShoppingBag' },
  { label: 'Payments', path: '/admin/payments', icon: 'CircleDollarSign' },
  { label: 'QR Codes', path: '/admin/qr-codes', icon: 'QrCode' },
  { label: 'Hardware Jobs', path: '/admin/hardware-jobs', icon: 'PackageSearch' },
  { label: 'AI Models', path: '/admin/ai-models', icon: 'BrainCircuit' },
  { label: 'Complaints', path: '/admin/support-tickets', icon: 'Headphones' },
  { label: 'Contact Messages', path: '/admin/contact-messages', icon: 'Mail' },
  { label: 'System Settings', path: '/admin/system-settings', icon: 'Settings' },
]

export function AdminLayout() {
  const session = readSession()

  function signOut() {
    clearSession()
    window.location.replace('/login')
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/admin" aria-label="PERFUMIA admin dashboard">
          <span className="atelier-brand-symbol">✿</span>
          <div>
            <strong>PERFUMIA</strong>
            <small>THE FRAGRANCE ATELIER</small>
          </div>
        </Link>

        <div className="atelier-nav-caption">THE ATELIER</div>
        <nav aria-label="Admin navigation">
          {sections.map(s => (
            <NavLink key={s.path} end={s.end} to={s.path}>
              {s.label === 'Perfumes' ? (
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="2.5" width="6" height="3" rx="0.7" />
                  <path d="M8 5.5h8v3H8zM8 8.5h8a3 3 0 0 1 3 3v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7a3 3 0 0 1 3-3Z" />
                  <path d="M9 13.5c2-1 4-1 6 0M9 17h6" />
                </svg>
              ) : <LegacyIcon name={s.icon} />} {s.label}
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-user-card">
            <span>
              {(session?.user?.name || session?.user?.email || 'A')
                .slice(0, 1)
                .toUpperCase()}
            </span>
            <div>
              <strong>{session?.user?.name || 'Administrator'}</strong>
              <small>{session?.user?.email}</small>
            </div>
          </div>

          <button type="button" onClick={signOut}>
            <LogOut /> Sign out
          </button>

          <a href="/">← Back to storefront</a>
        </div>
      </aside>

      <main className="admin-workspace">
        <div className="perfumia-admin-topbar">
          <div className="perfumia-topbar-label">
            <span className="perfumia-topbar-monogram" aria-hidden="true">
              <svg className="perfumia-topbar-flower" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" focusable="false">
                <circle cx="12" cy="7" r="3.5" />
                <circle cx="16.755" cy="10.455" r="3.5" />
                <circle cx="14.939" cy="16.045" r="3.5" />
                <circle cx="9.061" cy="16.045" r="3.5" />
                <circle cx="7.245" cy="10.455" r="3.5" />
                <circle className="perfumia-topbar-flower-core" cx="12" cy="12" r="2.55" />
              </svg>
            </span>
            <span>
              PERFUMIA
              <small>THE PINK ATELIER / ADMIN</small>
            </span>
          </div>

          <div className="perfumia-topbar-right">
            <span className="perfumia-topbar-status">
              <i /> LIVE CONSOLE
            </span>
            <span className="perfumia-topbar-avatar">
              {(session?.user?.name || 'A')
                .slice(0, 1)
                .toUpperCase()}
            </span>
            <span className="perfumia-topbar-name">
              {session?.user?.name || 'Administrator'}
            </span>
          </div>
        </div>

        <Outlet />
      </main>
    </div>
  )
}
