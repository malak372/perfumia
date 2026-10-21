import { useMemo, useState } from 'react'
import type { Perfume } from '../../shared/types'
import { ArrowRight, BottleIcon, Search, Sparkles } from '../../shared/Icons'
import { PerfumeMedia } from '../../shared/PerfumeMedia'

interface Props { perfumes: Perfume[]; loading: boolean; error?: string; onRetry: () => void; onViewPerfume: (perfume: Perfume) => void }
const money = (value: number | string) => Number.isFinite(Number(value)) ? `$${Number(value).toFixed(2)}` : 'Price unavailable'

export function Collection({ perfumes, loading, error, onRetry, onViewPerfume }: Props) {
  const [query, setQuery] = useState('')
  const [family, setFamily] = useState('All')
  const [showAll, setShowAll] = useState(false)
  const families = useMemo(() => ['All', ...Array.from(new Set(perfumes.map(p => p.fragranceFamily).filter(Boolean)))], [perfumes])
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase()
    return perfumes.filter(p => {
      if (family !== 'All' && family !== p.fragranceFamily) return false
      return !q || [p.name, p.brand, p.fragranceFamily, p.description || '', ...(p.notes || []), ...(p.tags || [])]
        .some(v => v.toLocaleLowerCase().includes(q))
    })
  }, [perfumes, query, family])
  const visible = showAll ? filtered : filtered.slice(0, 4)
  return <section className="collection-section" id="collection">
    <div className="collection-heading">
      <div><span className="section-kicker">THE FRAGRANCE EDIT · EXPLORE</span><h2>Discover your <em>signature scent.</em></h2><p>Beautiful fragrances from the PERFUMIA catalog, curated for thoughtful gifts.</p></div>
      <label className="catalog-search"><Search/><input value={query} onChange={e => {setQuery(e.target.value);setShowAll(false)}} placeholder="Search fragrance, notes, brand…" aria-label="Search fragrances"/></label>
    </div>
    {!loading && !error && perfumes.length > 0 && <div className="catalog-toolbar"><div className="catalog-filters" aria-label="Filter by fragrance family">{families.map(name => <button key={name} className={family === name ? 'active' : ''} type="button" aria-pressed={family === name} onClick={() => {setFamily(name);setShowAll(false)}}>{name}</button>)}</div><span className="catalog-count">{filtered.length} {filtered.length === 1 ? 'fragrance' : 'fragrances'}</span></div>}
    {loading && <div className="perfume-grid" aria-label="Loading fragrances">{Array.from({length:4},(_,i)=><div className="perfume-card perfume-card-skeleton" key={i}><div/><span/><b/><i/></div>)}</div>}
    {!loading && error && <div className="catalog-message catalog-empty-art error" role="alert"><div className="catalog-empty-icon"><BottleIcon/></div><div><span className="section-kicker">WE ARE STILL HERE</span><strong>We couldn't reach the collection.</strong><span>{error}</span></div><button className="button button-ghost" onClick={onRetry}>Try again <ArrowRight/></button></div>}
    {!loading && !error && perfumes.length === 0 && <div className="catalog-message catalog-empty-art"><div className="catalog-empty-icon"><Sparkles/></div><div><span className="section-kicker">A LITTLE SOMETHING SPECIAL IS COMING</span><strong>Our fragrance edit is on its way.</strong><span>There are no active fragrances to show yet. Activate a perfume in the admin catalog to display it here, even before stock is added.</span></div><button className="button button-ghost" onClick={onRetry}>Refresh collection <ArrowRight/></button></div>}
    {!loading && !error && perfumes.length > 0 && filtered.length === 0 && <div className="catalog-message"><strong>No matches found.</strong><span>Try a different note, brand, or fragrance family.</span><button className="button button-ghost" onClick={() => {setQuery('');setFamily('All')}}>Clear filters</button></div>}
    {!loading && !error && visible.length > 0 && <div className="perfume-grid">{visible.map(p=><article className="perfume-card" key={p.id}>
      <button className="perfume-image-button" type="button" onClick={()=>onViewPerfume(p)} aria-label={`View ${p.name}`}>
        <PerfumeMedia imageUrl={p.imageUrl} name={p.name} className="catalog-perfume-media"/>
        <span className={`perfume-stock${p.inStock === false ? ' out-of-stock' : ''}`}>{p.inStock === false ? 'Out of stock' : typeof p.availableStock === 'number' ? `${p.availableStock} available` : 'Available'}</span>
        <span className="perfume-card-index" aria-hidden="true">✦</span>
      </button>
      <div className="perfume-card-body"><span className="perfume-brand">{p.brand}</span><div className="perfume-name-row"><h3>{p.name}</h3><strong>{money(p.price)}</strong></div><p className="perfume-family">{p.fragranceFamily}{p.intensity ? ` · ${p.intensity.toLowerCase()}` : ''}</p>{p.notes?.length>0 && <p className="perfume-notes">{p.notes.slice(0,3).join(' · ')}</p>}<button className="view-perfume" type="button" onClick={()=>onViewPerfume(p)}>Explore fragrance <ArrowRight/></button></div>
    </article>)}</div>}
    {!loading && !error && filtered.length > 4 && <button className="collection-toggle" type="button" onClick={()=>setShowAll(v=>!v)}>{showAll ? 'Show selected collection' : `View all ${filtered.length} fragrances`} <ArrowRight/></button>}
  </section>
}
