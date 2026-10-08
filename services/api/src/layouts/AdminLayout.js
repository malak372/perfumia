import { useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, LogOut, Menu, Search, Sparkles, X } from 'lucide-react';
import { NAVIGATION } from '../constants/navigation';
import { useAuth } from '../features/auth/AuthContext';

export function AdminLayout() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const activeLabel = useMemo(() => {
    const item = [...NAVIGATION].reverse().find((nav) => location.pathname === nav.path || location.pathname.startsWith(`${nav.path}/`));
    return item?.label || 'Administration';
  }, [location.pathname]);

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="admin-shell">
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <div className="sidebar-head">
          <div className="brand-lockup">
            <div className="brand-mark"><Sparkles size={18} /></div>
            <div><strong>PERFUMIA</strong><span>Admin Console</span></div>
          </div>
          <button className="icon-button mobile-only" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>

        <nav className="sidebar-nav">
          <span className="nav-section-label">Workspace</span>
          {NAVIGATION.map(({ label, path, icon: Icon, exact }) => (
            <NavLink
              key={path}
              end={exact}
              to={path}
              onClick={() => setOpen(false)}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="avatar">{String(user?.name || user?.email || 'A').charAt(0).toUpperCase()}</div>
            <div><strong>{user?.name || 'Administrator'}</strong><span>{user?.email || ''}</span></div>
          </div>
          <button className="logout-button" onClick={handleLogout}><LogOut size={17} /> Sign out</button>
        </div>
      </aside>

      {open ? <button className="sidebar-overlay" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}

      <div className="admin-main">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button menu-button" onClick={() => setOpen(true)}><Menu size={19} /></button>
            <div><span className="topbar-kicker">PERFUMIA / ADMIN</span><strong>{activeLabel}</strong></div>
          </div>
          <div className="topbar-actions">
            <label className="top-search"><Search size={16} /><input placeholder="Quick search" /></label>
            <button className="icon-button"><Bell size={18} /></button>
            <button className="profile-chip">
              <div className="avatar small">{String(user?.name || user?.email || 'A').charAt(0).toUpperCase()}</div>
              <span>{user?.name || 'Admin'}</span>
              <ChevronDown size={15} />
            </button>
          </div>
        </header>
        <div className="content-wrap"><Outlet /></div>
      </div>
    </div>
  );
}
