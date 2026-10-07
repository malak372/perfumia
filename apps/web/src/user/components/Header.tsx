import { Link } from 'react-router-dom'
import { readSession } from '../../shared/auth'
import { Bag, Search, User } from '../../shared/Icons'

interface Props { onOpenFinder: () => void }

export function Header({ onOpenFinder }: Props) {
  const session = readSession()
  return (
    <header className="site-header">
      <a className="brand" href="#top" aria-label="PERFUMIA home">
        <span className="brand-word">PERFUMIA</span>
        <span className="brand-tagline">INTELLIGENT GIFTING</span>
      </a>
      <nav className="main-nav" aria-label="Main navigation">
        <a href="#top">Home</a>
        <a href="#collection">Perfumes</a>
        <button type="button" onClick={onOpenFinder}>AI Gift Finder</button>
        <a href="#how-it-works">How It Works</a>
        <a href="#track">Track Order</a>
        <a href="#about">About Us</a>
      </nav>
      <div className="header-actions">
        <a className="header-icon-link" href="#collection" aria-label="Search perfumes"><Search /></a>
        <Link className="header-account" to="/login"><User /><span>{session?.user?.name || (session ? 'Account' : 'Login')}</span></Link>
        <button className="header-gift" type="button" onClick={onOpenFinder}><Bag /><span>Gift now</span></button>
      </div>
    </header>
  )
}
