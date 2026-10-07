import type { Perfume } from '../../shared/types'
import { ArrowUpRight, Sparkles } from '../../shared/Icons'
import { PerfumeMedia } from '../../shared/PerfumeMedia'

interface Props {
  heroPerfume?: Perfume | null
  loading: boolean
  onOpenFinder: () => void
  onViewPerfume: (perfume: Perfume) => void
}

export function Hero({ heroPerfume, loading, onOpenFinder, onViewPerfume }: Props) {
  return (
    <section className="hero-section" id="top">
      <div className="hero-copy">
        <span className="section-kicker">✦ &nbsp; THE ART OF A THOUGHTFUL GIFT</span>
        <h1>A Gift They’ll Remember. <em>A Scent Chosen Just for Them.</em></h1>
        <p>Tell us who they are. PERFUMIA combines AI, fragrance preferences, and real-time inventory to discover their perfect scent and turn it into a personalized gift.</p>
        <div className="hero-actions">
          <button className="button button-primary" type="button" onClick={onOpenFinder}>Find Their Perfect Scent <ArrowUpRight /></button>
          <a className="button button-ghost" href="#collection">Explore Perfumes <ArrowUpRight /></a>
        </div>
        <div className="hero-note"><span>✓</span> Made personal. No account needed.</div>
      </div>

      <div className="hero-stage" aria-live="polite">
        <div className="hero-orbit hero-orbit-a" />
        <div className="hero-orbit hero-orbit-b" />
        <span className="hero-glint glint-a">✦</span>
        <span className="hero-glint glint-b">✧</span>
        <div className="hero-product-shell">
          {loading ? <div className="hero-product-skeleton" /> : heroPerfume ? (
            <PerfumeMedia imageUrl={heroPerfume.imageUrl} name={heroPerfume.name} className="hero-product-media" eager />
          ) : (
            <div className="hero-empty-product"><Sparkles /><strong>Your live collection belongs here.</strong><span>When the admin adds a perfume with stock, its database image can appear in this hero.</span></div>
          )}
        </div>
        {heroPerfume && (
          <button className="hero-editorial-card" type="button" onClick={() => onViewPerfume(heroPerfume)}>
            <span>THE PERFUMIA EDIT</span>
            <strong>{heroPerfume.name}</strong>
            <small>{heroPerfume.description || heroPerfume.fragranceFamily}</small>
          </button>
        )}
      </div>
    </section>
  )
}
