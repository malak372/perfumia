import { Bag, Search, Sparkles, User } from './Icons'

interface HeaderProps {
  onOpenFinder: () => void
}

export function Header({ onOpenFinder }: HeaderProps) {
  return (
    <header className="site-header">
      <a className="brand" href="#top" aria-label="PERFUMIA home">
        <span className="brand-mark">P</span>
        <span className="brand-copy"><strong>PERFUMIA</strong><small>SMART GIFT ATELIER</small></span>
      </a>

      <nav className="main-nav" aria-label="Main navigation">
        <a href="#collection">Collection</a>
        <a href="#experience">The experience</a>
        <button className="nav-ai" onClick={onOpenFinder}><Sparkles /> AI Gift Finder</button>
        <a href="#story">Our story</a>
      </nav>

      <div className="header-actions">
        <button className="icon-button" aria-label="Search"><Search /></button>
        <button className="icon-button" aria-label="Account"><User /></button>
        <button className="bag-button" onClick={onOpenFinder}><Bag /><span>Gift now</span></button>
      </div>
    </header>
  )
}
