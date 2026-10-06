import { Sparkles } from './Icons'

interface FooterProps { onOpenFinder: () => void }

export function Footer({ onOpenFinder }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div><div className="footer-logo">P</div><h2>Make the gift feel<br /><em>impossibly thoughtful.</em></h2><button onClick={onOpenFinder}><Sparkles /> Begin the experience</button></div>
        <div className="footer-links"><div><span>Explore</span><a href="#collection">Collection</a><a href="#experience">Gift finder</a><a href="#story">QR personalization</a></div><div><span>Guest</span><a href="#top">Track an order</a><a href="#top">Sign in</a><a href="#top">Create account</a></div><div><span>PERFUMIA</span><a href="#story">Our story</a><a href="#top">Support</a><a href="#top">Contact</a></div></div>
      </div>
      <div className="footer-bottom"><span>© 2026 PERFUMIA. Smart automated gifting.</span><span>Designed for meaningful moments.</span></div>
    </footer>
  )
}
