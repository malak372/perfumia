import { useMemo, useState } from 'react'
import type { Perfume } from '../../shared/types'
import { ArrowRight, Heart, Search } from '../../shared/Icons'
import { PerfumeMedia } from '../../shared/PerfumeMedia'

interface Props { perfumes: Perfume[]; loading: boolean; error?: string; onViewPerfume: (perfume: Perfume) => void }

export function Collection({ perfumes, loading, error, onViewPerfume }: Props) {
  const [query, setQuery] = useState('')
  const [showAll, setShowAll] = useState(false)
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return perfumes
    return perfumes.filter((p) => [p.name,p.brand,p.fragranceFamily,p.description || '',...(p.notes || []),...(p.tags || [])].some((v) => v.toLowerCase().includes(q)))
  }, [perfumes, query])
  const visible = showAll ? filtered : filtered.slice(0, 4)

  return <section className="collection-section" id="collection">
    <div className="collection-heading">
      <div><span className="section-kicker">✦ &nbsp; THE FRAGRANCE EDIT</span><h2>Discover Our Collection</h2><p>Only live perfume records from your database are shown here. Images and descriptions are exactly what the admin adds.</p></div>
      <label className="catalog-search"><Search /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the live collection" /></label>
    </div>
    {loading && <div className="perfume-grid">{Array.from({length:4},(_,i)=><div className="perfume-card perfume-card-skeleton" key={i}><div/><span/><b/><i/></div>)}</div>}
    {!loading && error && <div className="catalog-message error"><strong>We couldn’t load the perfume catalog.</strong><span>{error}</span></div>}
    {!loading && !error && perfumes.length === 0 && <div className="catalog-message"><strong>No available perfumes yet.</strong><span>Once the admin adds an active perfume and inventory, it appears here automatically. Nothing is hard-coded.</span></div>}
    {!loading && !error && perfumes.length > 0 && filtered.length === 0 && <div className="catalog-message"><strong>No perfume matches “{query}”.</strong><span>Try a name, brand, family, note, or tag.</span></div>}
    {!loading && !error && visible.length > 0 && <div className="perfume-grid">{visible.map((p)=><article className="perfume-card" key={p.id}>
      <button className="perfume-image-button" type="button" onClick={()=>onViewPerfume(p)} aria-label={`View ${p.name}`}>
        <PerfumeMedia imageUrl={p.imageUrl} name={p.name} className="catalog-perfume-media" />
        <span className="perfume-stock">{p.availableStock ?? 0} available</span><span className="perfume-heart"><Heart /></span>
      </button>
      <div className="perfume-card-body"><span className="perfume-brand">{p.brand}</span><div className="perfume-name-row"><h3>{p.name}</h3><strong>${Number(p.price).toFixed(0)}</strong></div><p className="perfume-family">{p.fragranceFamily}{p.intensity ? ` · ${p.intensity.toLowerCase()}` : ''}</p>{p.description && <p className="perfume-description">{p.description}</p>}{p.notes?.length > 0 && <p className="perfume-notes">{p.notes.slice(0,4).join(' · ')}</p>}<button className="view-perfume" type="button" onClick={()=>onViewPerfume(p)}>View Perfume <ArrowRight /></button></div>
    </article>)}</div>}
    {!loading && !error && filtered.length > 4 && <button className="collection-toggle" type="button" onClick={()=>setShowAll(v=>!v)}>{showAll ? 'Show curated view' : `Explore all ${filtered.length} perfumes`} <ArrowRight /></button>}
  </section>
}
