import type { Perfume } from '../../shared/types'
import { ArrowUpRight, Sparkles } from '../../shared/Icons'
interface Props { perfumes: Perfume[]; onOpenFinder: () => void }
export function AiPreview({ perfumes, onOpenFinder }: Props) {
  // Only suggest preference chips the live AI can currently match to stocked perfumes.
  const availablePerfumes = perfumes.filter(p => p.active !== false && p.inStock !== false)
  const families = Array.from(new Set(availablePerfumes.map(p=>p.fragranceFamily).filter(Boolean))).slice(0,3)
  const notes = Array.from(new Set(availablePerfumes.flatMap(p=>p.notes || []))).slice(0,3)
  return <section className="ai-preview-section" id="ai-finder">
    <div className="ai-preview-intro"><div><span className="section-kicker">✦ &nbsp; AI GIFT FINDER</span><h2>You know them. We’ll find their scent.</h2></div><div><p>Their personality is the starting point. PERFUMIA combines preferences with available inventory and returns the three most suitable perfumes.</p><button className="text-link" type="button" onClick={onOpenFinder}>Start the real questionnaire <ArrowUpRight /></button></div></div>
    <div className="ai-preview-grid">
      <div className="questionnaire-preview"><div className="preview-panel-heading"><h3>A little about them</h3><span>6 details. One thoughtful gift.</span></div>
        <div className="preview-fields two-col"><div><label>Age</label><span className="mock-input">25–34 years</span></div><div><label>Gender</label><span className="mock-choice-row"><b className="selected">Woman</b><b>Man</b><b>Any</b></span></div></div>
        <div className="preview-fields two-col"><div><label>Interests</label><span className="mock-choice-row"><b className="selected">Art & culture</b><b>Travel</b><b>Nature</b></span></div><div><label>Fragrance preferences</label><span className="mock-choice-row">{families.length ? families.map((x,i)=><b className={i===0?'selected':''} key={x}>{x}</b>) : <b>Loaded from catalog</b>}</span></div></div>
        <div className="preview-fields two-col"><div><label>Scent notes</label><span className="mock-choice-row">{notes.length ? notes.map(x=><b key={x}>{x}</b>) : <b>Loaded from catalog</b>}</span></div><div><label>Budget</label><span className="mock-budget"><i/><b>Choose your range</b></span></div></div>
        <div className="preview-footer"><button className="button button-primary" type="button" onClick={onOpenFinder}>Start AI Recommendation <Sparkles /></button><span>No login. Just a little inspiration.</span></div>
      </div>
      <div className="recommendation-preview"><span className="section-kicker"><Sparkles /> THREE SCENTS. ONE PERFECT FEELING.</span><p>Your real matches are generated only after the backend ranks currently available perfumes.</p><div className="empty-match-stack">{[1,2,3].map(rank=><div className="empty-match" key={rank}><span>0{rank}</span><div><strong>{rank===1?'Closest match':'Alternative match'}</strong><small>Live result from your recommendation endpoint</small></div></div>)}</div><button className="recommendation-cta" type="button" onClick={onOpenFinder}>Reveal live matches <ArrowUpRight /></button></div>
    </div>
  </section>
}
