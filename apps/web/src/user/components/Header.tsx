import { useState } from 'react'
import { Link } from 'react-router-dom'
import { readSession } from '../../shared/auth'
import { BrandMark } from '../../shared/BrandMark'
import { Bag, Search, User, X } from '../../shared/Icons'

interface Props { onOpenFinder: () => void }

export function Header({ onOpenFinder }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const session = readSession()
  const closeMenu = () => setMenuOpen(false)
  const startGift = () => { closeMenu(); onOpenFinder() }
  return <header className="site-header" id="site-navigation">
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
      <Link className="header-account" to={session?.user.role === 'USER' ? '/my-orders' : '/login'} aria-label={session ? 'View your account and orders' : 'Sign in'}>
        <User/><span>{session?.user.name?.split(' ')[0] || (session ? 'Account' : 'Sign In')}</span>
      </Link>
      <button className="mobile-menu-button" type="button" aria-expanded={menuOpen} aria-controls="perfumia-navigation" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} onClick={() => setMenuOpen(s => !s)}>
        {menuOpen ? <X/> : <span className="menu-lines"><i/><i/><i/></span>}
      </button>
    </div>
  </header>
}
