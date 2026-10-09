import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { signOutAccount } from '../../shared/api'
import { readSession } from '../../shared/auth'
import { BrandMark } from '../../shared/BrandMark'
import { Bag, LogOut, Search, User, X } from '../../shared/Icons'

interface Props { onOpenFinder: () => void }

export function Header({ onOpenFinder }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [session, setSession] = useState(() => readSession())
  const [signingOut, setSigningOut] = useState(false)
  const [logoutWarning, setLogoutWarning] = useState('')

  // Keep the navigation synchronized when a session changes in this or another tab.
  useEffect(() => {
    const syncSession = () => setSession(readSession())
    window.addEventListener('perfumia-auth-changed', syncSession)
    window.addEventListener('storage', syncSession)
    return () => {
      window.removeEventListener('perfumia-auth-changed', syncSession)
      window.removeEventListener('storage', syncSession)
    }
  }, [])

  const closeMenu = () => setMenuOpen(false)
  const startGift = () => { closeMenu(); onOpenFinder() }

  async function handleSignOut() {
    if (signingOut || !session) return
    setSigningOut(true)
    setLogoutWarning('')
    closeMenu()
    try {
      const revoked = await signOutAccount()
      // No redirect needed: sign out leaves the visitor on PERFUMIA's home dashboard.
      if (!revoked) setLogoutWarning('Signed out on this device. Server-side sign out could not be confirmed. Please retry when the connection is available.')
    } finally {
      setSigningOut(false)
    }
  }

  return <>
    <header className="site-header" id="site-navigation">
      <a className="brand" href="#top" aria-label="PERFUMIA — Home" onClick={closeMenu}>
        <BrandMark className="brand-lotus" />
        <span className="brand-lockup"><strong className="brand-word">PERFUMIA</strong><small className="brand-tagline">THOUGHTFULLY YOURS</small></span>
      </a>
      <nav id="perfumia-navigation" className={`main-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main navigation">
        <a className="nav-home" href="#top" onClick={closeMenu}>Home</a>
        <button type="button" onClick={startGift}>Find a Gift</button>
        <a href="#collection" onClick={closeMenu}>Perfumes</a>
        <a href="#about" onClick={closeMenu}>About</a>
        <a href="#how-it-works" onClick={closeMenu}>How It Works</a>
        <a href="#contact" onClick={closeMenu}>Contact</a>
        {session?.user.role === 'USER' && <Link to="/my-orders" onClick={closeMenu}>My Orders</Link>}
      </nav>
      <div className="header-actions">
        <a className="header-search header-icon-link" href="#collection" aria-label="Search perfumes" onClick={closeMenu}><Search/></a>
        <button className="header-gift" type="button" onClick={startGift} aria-label="Create a gift"><Bag/></button>
        <Link className="header-account" to={session?.user.role === 'ADMIN' ? '/admin' : session ? '/' : '/login'} aria-label={session ? 'Back to your dashboard' : 'Sign in'} onClick={closeMenu}>
          <User/><span>{session?.user.name?.split(' ')[0] || (session ? 'Dashboard' : 'Sign In')}</span>
        </Link>
        {session && <button
          className="header-sign-out"
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          aria-label={signingOut ? 'Signing out' : 'Sign out of PERFUMIA'}
        ><LogOut/><span>{signingOut ? 'Signing out…' : 'Sign Out'}</span></button>}
        <button className="mobile-menu-button" type="button" aria-expanded={menuOpen} aria-controls="perfumia-navigation" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} onClick={() => setMenuOpen(s => !s)}>
          {menuOpen ? <X/> : <span className="menu-lines"><i/><i/><i/></span>}
        </button>
      </div>
    </header>
    {logoutWarning && <div className="pf-signout-notice" role="alert">{logoutWarning}</div>}
  </>
}
