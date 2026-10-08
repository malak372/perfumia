import { Link } from 'react-router-dom'
import { BrandMark } from '../../shared/BrandMark'
import { ArrowRight, Heart } from '../../shared/Icons'

interface Props { onOpenFinder: () => void }
export function Footer({ onOpenFinder }: Props) {
  return <footer className="site-footer footer-refined">
    <div className="footer-invitation">
      <div><span className="section-kicker">A LITTLE SOMETHING EXTRAORDINARY</span><h2>Every beautiful gift<br/><em>begins with a thought.</em></h2></div>
      <button type="button" onClick={onOpenFinder} className="footer-gift-button">Find their perfect scent <ArrowRight/></button>
    </div>
    <div className="footer-refined-main">
      <div className="footer-refined-brand"><div className="footer-brand-lockup"><BrandMark className="footer-lotus"/><strong>PERFUMIA</strong></div><p>More than a perfume. A thoughtfully chosen fragrance, a personal message, and a gift made to be remembered.</p><span className="footer-signature"><Heart/> THOUGHTFULLY YOURS</span></div>
      <nav className="footer-refined-links" aria-label="Footer explore"><span>DISCOVER</span><a href="#top">Home</a><a href="#collection">Our fragrances</a><button type="button" onClick={onOpenFinder}>Find a gift</button><a href="#how-it-works">How it works</a></nav>
      <nav className="footer-refined-links" aria-label="Footer experience"><span>YOUR EXPERIENCE</span><a href="#gift-box">The gift box</a><a href="#automation">Behind the scenes</a><a href="#track">Track a gift</a><Link to="/my-orders">My orders</Link></nav>
      <div className="footer-refined-help"><span>WE'RE HERE TO HELP</span><h3>Need a hand?</h3><p>Questions about an order or choosing the perfect surprise?</p><a href="#contact">Get in touch <ArrowRight/></a></div>
    </div>
    <div className="footer-refined-bottom"><span>© {new Date().getFullYear()} PERFUMIA. Crafted with care.</span><a href="#top">Back to top ↑</a></div>
  </footer>
}
