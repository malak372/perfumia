import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BrandMark } from '../../shared/BrandMark'

interface AuthLayoutProps {
  children: ReactNode
  chapter?: string
  variant?: 'login' | 'register' | 'verify' | 'forgot' | 'reset'
  illustrationTitle?: string
  illustrationDetail?: string
}

/** Shared identity for customer authentication. No admin styles/routes are affected. */
export function AuthLayout({ children, chapter, variant, illustrationTitle = 'Every beautiful gift starts with a little love.', illustrationDetail = 'Your memories, your fragrance, your PERFUMIA story.' }: AuthLayoutProps) {
  return <main className={`pf-auth${variant ? ` pf-auth--${variant}` : ''}`} id="top">
    <div className="pf-auth-glow" aria-hidden="true" />
    <div className="pf-auth-shell">
      <aside className="pf-auth-story" aria-label="PERFUMIA gifting experience">
        <div className="pf-auth-photo" aria-hidden="true" />
        <div className="pf-auth-story-shade" aria-hidden="true" />
        <Link to="/" className="pf-auth-story-brand" aria-label="PERFUMIA home">
          <BrandMark />
          <span><strong>PERFUMIA</strong><small>THOUGHTFULLY YOURS</small></span>
        </Link>
        <div className="pf-auth-story-copy">
          <span className="pf-auth-story-overline"><span className="pf-auth-sparkle">✦</span> THE ART OF THOUGHTFUL GIFTING</span>
          <h2>{illustrationTitle}</h2>
          <p>{illustrationDetail}</p>
          <div className="pf-auth-story-rule"><span /><BrandMark /><span /></div>
        </div>
        <span className="pf-auth-story-signature">A little magic, made personal.</span>
      </aside>
      <section className="pf-auth-paper">
        <div className="pf-auth-paper-head">
          <Link to="/" className="pf-auth-mobile-brand" aria-label="PERFUMIA home"><BrandMark /><strong>PERFUMIA</strong></Link>
          <Link to="/" className="pf-auth-return"><span aria-hidden="true">←</span> Back to the boutique</Link>
        </div>
        <div className="pf-auth-form-area">
          {chapter && <div className="pf-auth-chapter"><span className="pf-auth-chapter-line" /> {chapter}</div>}
          {children}
        </div>
        <div className="pf-auth-paper-foot"><BrandMark /> <span>MADE WITH HEART · PERFUMIA</span></div>
      </section>
    </div>
  </main>
}
