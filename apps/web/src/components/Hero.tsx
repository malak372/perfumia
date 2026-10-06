import { useEffect, useRef, type CSSProperties } from 'react'
import type { Perfume } from '../types/perfumia'
import { ArrowUpRight, Play, Sparkles } from './Icons'
import { PerfumeBottle } from './PerfumeBottle'

interface HeroProps {
  heroPerfume?: Perfume | null
  onOpenFinder: () => void
}

const petals = Array.from({ length: 16 }, (_, i) => i)

export function Hero({ heroPerfume, onOpenFinder }: HeroProps) {
  const visualRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = visualRef.current
    if (!el) return

    const onMove = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect()
      const x = (event.clientX - rect.left) / rect.width - 0.5
      const y = (event.clientY - rect.top) / rect.height - 0.5
      el.style.setProperty('--mx', `${x * 18}px`)
      el.style.setProperty('--my', `${y * 12}px`)
      el.style.setProperty('--rx', `${-y * 8}deg`)
      el.style.setProperty('--ry', `${x * 10}deg`)
    }
    const onLeave = () => {
      el.style.setProperty('--mx', '0px')
      el.style.setProperty('--my', '0px')
      el.style.setProperty('--rx', '0deg')
      el.style.setProperty('--ry', '0deg')
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  const heroName = heroPerfume?.name || 'Velvet Bloom'
  const heroFamily = heroPerfume?.fragranceFamily || 'Rose · vanilla · soft amber'

  return (
    <section className="hero-section" id="top">
      <div className="hero-aurora hero-aurora-one" />
      <div className="hero-aurora hero-aurora-two" />
      <div className="petal-field" aria-hidden="true">
        {petals.map((petal) => <i key={petal} style={{ '--i': petal } as CSSProperties} />)}
      </div>

      <div className="hero-copy hero-copy-left">
        <div className="eyebrow"><span /> A gift chosen by intelligence, finished by hand</div>
        <h1>Give them a scent<br />that feels <em>personal.</em></h1>
        <p>Tell PERFUMIA who you are gifting. Our AI matches their personality with in-stock fragrances, then your gift is prepared automatically — from perfume selection to the personalized QR message.</p>
        <div className="hero-cta-row">
          <button className="primary-cta" onClick={onOpenFinder}><Sparkles /> Find their perfume <ArrowUpRight /></button>
          <a className="text-cta" href="#collection">Explore the collection <span>↘</span></a>
        </div>
        <div className="trust-row">
          <span><b>01</b> AI matched</span><i />
          <span><b>02</b> Personalised</span><i />
          <span><b>03</b> Automatically prepared</span>
        </div>
      </div>

      <div className="hero-visual" ref={visualRef}>
        <div className="orbit orbit-one"><span /></div>
        <div className="orbit orbit-two"><span /></div>
        <div className="orbit orbit-three" />
        <div className="halo halo-one" />
        <div className="halo halo-two" />
        <div className="bottle-wrap">
          <div className="bottle-spark bottle-spark-a">✦</div>
          <div className="bottle-spark bottle-spark-b">✧</div>
          <PerfumeBottle imageUrl={heroPerfume?.imageUrl} name={heroName} />
        </div>
        <div className="floating-note note-one"><small>Top note</small><strong>{heroPerfume?.notes?.[0] || 'Rose'}</strong></div>
        <div className="floating-note note-two"><small>Character</small><strong>{heroPerfume?.intensity ? `${heroPerfume.intensity.toLowerCase()} intensity` : 'Softly radiant'}</strong></div>
        <div className="visual-caption"><span>Featured essence</span><strong>{heroName}</strong><small>{heroFamily}</small></div>
      </div>

      <div className="hero-sidecard">
        <button className="story-card" onClick={onOpenFinder}>
          <span className="story-icon"><Play /></span>
          <span><small>60-second experience</small><strong>Meet the AI gift finder</strong></span>
        </button>
        <div className="side-stat"><strong>3</strong><span>curated matches,<br />not endless scrolling.</span></div>
      </div>

      <div className="hero-scroll"><span>SCROLL TO DISCOVER</span><i /></div>
    </section>
  )
}
