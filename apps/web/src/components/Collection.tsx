import { useMemo, useState } from 'react'
import type { Perfume } from '../types/perfumia'
import { ArrowUpRight, ChevronLeft, ChevronRight, Sparkles } from './Icons'
import { PerfumeBottle } from './PerfumeBottle'

interface CollectionProps {
  perfumes: Perfume[]
  loading: boolean
  onOpenFinder: () => void
}

const demoPerfumes: Perfume[] = [
  { id: 'demo-1', sku: 'PF-ROSE', name: 'Velvet Bloom', brand: 'PERFUMIA', price: 86, fragranceFamily: 'Floral Amber', notes: ['Rose', 'Vanilla', 'Amber'], tags: ['romantic', 'elegant'], intensity: 'MEDIUM', longevity: 'LONG', description: 'A luminous rose wrapped in soft vanilla and warm amber.', imageUrl: null },
  { id: 'demo-2', sku: 'PF-CITRUS', name: 'Golden Citrus', brand: 'PERFUMIA', price: 74, fragranceFamily: 'Citrus Floral', notes: ['Bergamot', 'Neroli', 'Musk'], tags: ['fresh', 'bright'], intensity: 'LIGHT', longevity: 'MODERATE', description: 'Bright bergamot and neroli with a polished musky trail.', imageUrl: null },
  { id: 'demo-3', sku: 'PF-OUD', name: 'Noir Santal', brand: 'PERFUMIA', price: 98, fragranceFamily: 'Woody Amber', notes: ['Sandalwood', 'Saffron', 'Tonka'], tags: ['deep', 'evening'], intensity: 'STRONG', longevity: 'LONG', description: 'A dark, smooth woody signature with saffron warmth.', imageUrl: null },
  { id: 'demo-4', sku: 'PF-PEONY', name: 'Pink Reverie', brand: 'PERFUMIA', price: 82, fragranceFamily: 'Soft Floral', notes: ['Peony', 'Pear', 'Cashmere'], tags: ['soft', 'modern'], intensity: 'MEDIUM', longevity: 'MODERATE', description: 'Airy peony, juicy pear and a quiet cashmere finish.', imageUrl: null },
]

export function Collection({ perfumes, loading, onOpenFinder }: CollectionProps) {
  const [offset, setOffset] = useState(0)
  const source = perfumes.length ? perfumes : demoPerfumes
  const visible = useMemo(() => Array.from({ length: Math.min(4, source.length) }, (_, index) => source[(index + offset) % source.length]), [source, offset])
  const move = (delta: number) => setOffset((current) => (current + delta + source.length) % source.length)

  return (
    <section className="collection-section" id="collection">
      <div className="section-heading-row">
        <div>
          <span className="section-kicker">THE PERFUMIA EDIT</span>
          <h2>Fragrances worth<br /><em>remembering.</em></h2>
        </div>
        <div className="section-heading-copy">
          <p>Every fragrance shown here is connected to live inventory, so guests only discover scents the system can actually prepare.</p>
          <div className="slider-buttons"><button onClick={() => move(-1)} aria-label="Previous"><ChevronLeft /></button><button onClick={() => move(1)} aria-label="Next"><ChevronRight /></button></div>
        </div>
      </div>

      <div className={`perfume-grid ${loading ? 'is-loading' : ''}`}>
        {visible.map((perfume, index) => (
          <article className="perfume-card" key={`${perfume.id}-${index}`}>
            <div className="perfume-card-art">
              <span className="card-index">0{index + 1}</span>
              <span className="stock-pill">{perfume.availableStock ? `${perfume.availableStock} available` : perfumes.length ? 'Available' : 'Preview'}</span>
              <div className="mini-bottle"><PerfumeBottle imageUrl={perfume.imageUrl} name={perfume.name} /></div>
              <div className="card-wash" />
              <button className="card-gift-button" onClick={onOpenFinder}><Sparkles /> Match as a gift</button>
            </div>
            <div className="perfume-card-meta">
              <div><span>{perfume.fragranceFamily}</span><h3>{perfume.name}</h3></div>
              <strong>${Number(perfume.price).toFixed(0)}</strong>
            </div>
            <p>{perfume.notes?.slice(0, 3).join(' · ') || perfume.description}</p>
          </article>
        ))}
      </div>

      <button className="collection-link" onClick={onOpenFinder}>Find the right one for someone special <ArrowUpRight /></button>
    </section>
  )
}
