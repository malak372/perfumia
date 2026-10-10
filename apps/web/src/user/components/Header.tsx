import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { listCustomerNotifications, signOutAccount } from '../../shared/api'
import { readSession } from '../../shared/auth'
import { BrandMark } from '../../shared/BrandMark'
import { ArrowRight, Bag, Bell, ChevronDown, Lock, LogOut, Search, Settings, User, X } from '../../shared/Icons'

interface Props { onOpenFinder?: () => void }

export function Header({ onOpenFinder }: Props) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [session, setSession] = useState(readSession)
  const [signingOut, setSigningOut] = useState(false)
  const [unread, setUnread] = useState(0)
  const accountRef = useRef<HTMLDivElement>(null)
  const isCustomer = session?.user.role === 'USER'
  const firstName = session?.user.name?.trim().split(/\s+/)[0] || 'My Account'

  useEffect(() => {
    const sync = () => setSession(readSession())
    window.addEventListener('perfumia-auth-changed', sync)
    window.addEventListener('storage', sync)
    return () => { window.removeEventListener('perfumia-auth-changed', sync); window.removeEventListener('storage', sync) }
  }, [])
  useEffect(() => { setMenuOpen(false); setAccountOpen(false) }, [pathname])
  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) setAccountOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setAccountOpen(false); setMenuOpen(false) }
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onPointer); document.removeEventListener('keydown', onKey) }
  }, [])

  useEffect(() => {
    if (!isCustomer) { setUnread(0); return }
    let mounted = true
    const refresh = () => listCustomerNotifications().then(items => {
      if (mounted) setUnread(items.filter(item => !item.read).length)
    }).catch(() => { if (mounted) setUnread(0) })
    void refresh()
    window.addEventListener('perfumia-notifications-updated', refresh)
    return () => { mounted = false; window.removeEventListener('perfumia-notifications-updated', refresh) }
  }, [isCustomer, pathname])

  const closeMenus = () => { setMenuOpen(false); setAccountOpen(false) }
  const startOrder = () => {
    closeMenus()
    if (onOpenFinder) onOpenFinder()
    else navigate('/?new-order=1')
  }
  async function handleSignOut() {
    if (!session || signingOut) return
    setSigningOut(true)
    closeMenus()
    try {
      const revoked = await signOutAccount()
      navigate('/login', { replace: true, state: !revoked ? { logoutWarning: 'You are signed out on this browser, but we could not confirm server session revocation.' } : undefined })
    } finally { setSigningOut(false) }
  }

  return <>
    <header className={`site-header ${isCustomer ? 'pf-portal-header' : ''}`} id="site-navigation">
      <Link className="brand" to="/" aria-label="PERFUMIA — Home" onClick={closeMenus}>
        <BrandMark className="brand-lotus" />
        <span className="brand-lockup"><strong className="brand-word">PERFUMIA</strong><small className="brand-tagline">THOUGHTFULLY YOURS</small></span>
      </Link>
      <nav id="perfumia-navigation" className={`main-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main navigation">
        {isCustomer ? <>
          <NavLink end to="/" onClick={closeMenus} className={({ isActive }) => isActive ? 'pf-nav-active' : ''}>Home</NavLink>
          <button className="pf-new-order-link" type="button" onClick={startOrder}>New Order</button>
          <NavLink to="/my-orders" onClick={closeMenus} className={({ isActive }) => isActive ? 'pf-nav-active' : ''}>My Orders</NavLink>
          <NavLink to="/invoices" onClick={closeMenus} className={({ isActive }) => isActive ? 'pf-nav-active' : ''}>Invoices</NavLink>
          <NavLink to="/complaints" onClick={closeMenus} className={({ isActive }) => isActive ? 'pf-nav-active' : ''}>Complaints</NavLink>
          <Link to="/#contact" onClick={closeMenus}>Contact Us</Link>
        </> : <>
          <Link to="/" onClick={closeMenus}>Home</Link>
          <button type="button" onClick={startOrder}>Find a Gift</button>
          <Link to="/#collection" onClick={closeMenus}>Perfumes</Link>
          <Link to="/#about" onClick={closeMenus}>About</Link>
          <Link to="/#how-it-works" onClick={closeMenus}>How It Works</Link>
          <Link to="/#contact" onClick={closeMenus}>Contact</Link>
        </>}
      </nav>
      <div className="header-actions">
        {isCustomer && <Link className="pf-header-bell" to="/notifications" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} onClick={closeMenus}><Bell/>{unread > 0 && <span className="pf-header-count">{unread > 9 ? '9+' : unread}</span>}</Link>}
        {!isCustomer && <Link className="header-search header-icon-link" to="/#collection" aria-label="Search perfumes" onClick={closeMenus}><Search/></Link>}
        {!isCustomer && <button className="header-gift" type="button" onClick={startOrder} aria-label="Start a new gift order"><Bag/></button>}
        {session ? <div className="pf-profile-wrap" ref={accountRef}>
          <button className={`header-account pf-profile-trigger ${accountOpen ? 'is-expanded' : ''}`} type="button" aria-label={`Account menu for ${firstName}`} aria-haspopup="menu" aria-expanded={accountOpen} aria-controls="pf-account-menu" onClick={() => { setAccountOpen(s => !s); setMenuOpen(false) }}>
            <span className="pf-avatar" aria-hidden="true">{firstName[0]?.toUpperCase()}</span>
            <span className="pf-profile-label">{firstName}</span>
            <ChevronDown className="pf-chevron" aria-hidden="true"/>
          </button>
          {accountOpen && <div id="pf-account-menu" className="pf-profile-menu" role="menu">
            <div className="pf-menu-identity"><span className="pf-avatar pf-avatar-large">{firstName[0]?.toUpperCase()}</span><div><strong>{session.user.name || 'PERFUMIA member'}</strong><small>{session.user.email}</small></div></div>
            <div className="pf-menu-divider"/>
            {isCustomer ? <>
              <Link role="menuitem" to="/settings" onClick={closeMenus}><Settings/> Profile & settings <ArrowRight/></Link>
              <Link role="menuitem" to="/security" onClick={closeMenus}><Lock/> Password & security <ArrowRight/></Link>
            </> : <Link role="menuitem" to="/admin" onClick={closeMenus}><User/> Admin dashboard <ArrowRight/></Link>}
            <div className="pf-menu-divider"/>
            <button role="menuitem" type="button" className="pf-menu-logout" onClick={handleSignOut} disabled={signingOut}><LogOut/>{signingOut ? 'Signing out…' : 'Log out'}<ArrowRight/></button>
          </div>}
        </div> : <Link className="header-account" to="/login" onClick={closeMenus}><User/><span>Sign In</span></Link>}
        <button className="mobile-menu-button" type="button" aria-expanded={menuOpen} aria-controls="perfumia-navigation" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} onClick={() => { setMenuOpen(s => !s); setAccountOpen(false) }}>
          {menuOpen ? <X/> : <span className="menu-lines"><i/><i/><i/></span>}
        </button>
      </div>
    </header>
  </>
}
