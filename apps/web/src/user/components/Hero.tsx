import { ArrowRight, Gift } from '../../shared/Icons'

interface Props { onOpenFinder: () => void }

export function Hero({ onOpenFinder }: Props) {
  return <section className="hero-section" id="top" aria-labelledby="hero-title">
    <div className="hero-copy">
      <span className="section-kicker">MORE THAN A PERFUME</span>
      <h1 id="hero-title">A Gift That<br/><em>Speaks From the Heart</em></h1>
      <p>Let PERFUMIA help you find the perfect scent, personalize your gift, and prepare it with love using our smart automated system.</p>
      <div className="hero-actions">
        <button className="button button-primary" type="button" onClick={onOpenFinder}><Gift/> Find the Perfect Gift <ArrowRight/></button>
        <a className="button button-ghost" href="#collection">Explore Perfumes</a>
      </div>
    </div>
    <div className="hero-stage">
      <img className="hero-gift-photo" src="/perfumia-gift-hero.webp" alt="PERFUMIA blush-pink gift boxes with golden lotus, QR message artwork and a red wax seal" loading="eager" fetchPriority="high"/>
    </div>
  </section>
}
