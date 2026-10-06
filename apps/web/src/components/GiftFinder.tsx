import { useEffect, useMemo, useState } from 'react'
import { createGuestOrder, getRecommendations } from '../lib/api'
import type { CreatedOrder, RecommendationItem, RecommendationRequest, RecommendationResponse } from '../types/perfumia'
import { ArrowUpRight, Check, ChevronLeft, Sparkles, X } from './Icons'
import { PerfumeBottle } from './PerfumeBottle'

interface GiftFinderProps {
  open: boolean
  onClose: () => void
}

type FinderStage = 'profile' | 'scent' | 'results' | 'checkout' | 'success'

const noteOptions = ['rose', 'vanilla', 'jasmine', 'bergamot', 'musk', 'amber', 'oud', 'sandalwood', 'citrus', 'peony']
const interestOptions = ['fashion', 'travel', 'art', 'nature', 'music', 'sports', 'luxury', 'reading']

export function GiftFinder({ open, onClose }: GiftFinderProps) {
  const [stage, setStage] = useState<FinderStage>('profile')
  const [recipientName, setRecipientName] = useState('')
  const [age, setAge] = useState('')
  const [gender, setGender] = useState<RecommendationRequest['recipientGender']>()
  const [budget, setBudget] = useState(90)
  const [interests, setInterests] = useState<string[]>([])
  const [notes, setNotes] = useState<string[]>([])
  const [intensity, setIntensity] = useState<RecommendationRequest['intensity']>()
  const [longevity, setLongevity] = useState<RecommendationRequest['longevity']>()
  const [description, setDescription] = useState('')
  const [result, setResult] = useState<RecommendationResponse | null>(null)
  const [selected, setSelected] = useState<RecommendationItem | null>(null)
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [messageType, setMessageType] = useState<'NONE' | 'TEXT' | 'VOICE'>('TEXT')
  const [messageText, setMessageText] = useState('')
  const [order, setOrder] = useState<CreatedOrder | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  const progress = useMemo(() => ({ profile: 20, scent: 40, results: 64, checkout: 84, success: 100 }[stage]), [stage])

  const toggle = (value: string, values: string[], setter: (value: string[]) => void) => {
    setter(values.includes(value) ? values.filter((x) => x !== value) : [...values, value])
  }

  const reset = () => {
    setStage('profile'); setResult(null); setSelected(null); setOrder(null); setError('')
  }

  const close = () => { onClose(); setTimeout(reset, 350) }

  async function submitRecommendation() {
    if (!recipientName.trim()) { setError('Add the recipient name first.'); setStage('profile'); return }
    setBusy(true); setError('')
    try {
      const response = await getRecommendations({
        recipientName: recipientName.trim(),
        age: age ? Number(age) : undefined,
        recipientGender: gender,
        budget,
        interests,
        preferredNotes: notes,
        intensity,
        longevity,
        description: description.trim() || undefined,
      })
      setResult(response)
      setSelected(response.recommendations[0] || null)
      setStage('results')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create recommendations.') }
    finally { setBusy(false) }
  }

  async function submitOrder() {
    if (!result || !selected || !result.guestToken) return
    if (!email.trim()) { setError('Email is required for a guest order.'); return }
    if (messageType === 'TEXT' && !messageText.trim()) { setError('Write the message you want them to see.'); return }
    setBusy(true); setError('')
    try {
      const created = await createGuestOrder({
        preferenceId: result.preferenceId,
        recommendationRunId: result.recommendationRunId,
        selectedPerfumeId: selected.perfume.id,
        source: 'WEB',
        contactEmail: email.trim(),
        contactPhone: phone.trim() || undefined,
        giftMessageType: messageType,
        messageText: messageType === 'TEXT' ? messageText.trim() : undefined,
      }, result.guestToken)
      setOrder(created)
      setStage('success')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create your order.') }
    finally { setBusy(false) }
  }

  if (!open) return null

  return (
    <div className="finder-overlay" role="dialog" aria-modal="true" aria-label="AI Gift Finder">
      <button className="finder-backdrop" onClick={close} aria-label="Close gift finder" />
      <aside className="finder-panel">
        <div className="finder-topbar">
          <div><span className="finder-logo">P</span><span><strong>AI GIFT FINDER</strong><small>Curated by PERFUMIA</small></span></div>
          <button className="finder-close" onClick={close}><X /></button>
        </div>
        <div className="finder-progress"><span style={{ width: `${progress}%` }} /></div>

        <div className="finder-content">
          {stage === 'profile' && <>
            <span className="finder-step">STEP 1 · THE PERSON</span>
            <h2>Who are we<br /><em>choosing for?</em></h2>
            <p className="finder-lead">A few details give the recommendation engine the right context.</p>
            <div className="field-grid two">
              <label><span>Name *</span><input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="e.g. Lina" /></label>
              <label><span>Age</span><input type="number" min="1" max="120" value={age} onChange={(e) => setAge(e.target.value)} placeholder="e.g. 24" /></label>
            </div>
            <div className="field-block"><span>They identify as</span><div className="choice-row">{([['FEMALE','Her'],['MALE','Him'],['OTHER','Other'],['PREFER_NOT_TO_SAY','Prefer not to say']] as const).map(([value,label]) => <button key={value} className={gender === value ? 'active' : ''} onClick={() => setGender(value)}>{label}</button>)}</div></div>
            <div className="field-block"><span>What are they into?</span><div className="chip-row">{interestOptions.map((item) => <button key={item} onClick={() => toggle(item, interests, setInterests)} className={interests.includes(item) ? 'active' : ''}>{interests.includes(item) && <Check />}{item}</button>)}</div></div>
            <label className="budget-field"><span><b>Your perfume budget</b><strong>${budget}</strong></span><input type="range" min="30" max="250" step="5" value={budget} onChange={(e) => setBudget(Number(e.target.value))} /></label>
            <button className="finder-next" onClick={() => { if (!recipientName.trim()) { setError('Add the recipient name first.'); return } setError(''); setStage('scent') }}>Continue <ArrowUpRight /></button>
          </>}

          {stage === 'scent' && <>
            <button className="finder-mini-back" onClick={() => setStage('profile')}><ChevronLeft /> Back</button>
            <span className="finder-step">STEP 2 · THE SCENT</span>
            <h2>What should it<br /><em>feel like?</em></h2>
            <p className="finder-lead">Skip anything you do not know. PERFUMIA can still make a strong match.</p>
            <div className="field-block"><span>Notes they might love</span><div className="chip-row scent-chips">{noteOptions.map((item) => <button key={item} onClick={() => toggle(item, notes, setNotes)} className={notes.includes(item) ? 'active' : ''}>{notes.includes(item) && <Check />}{item}</button>)}</div></div>
            <div className="field-grid two">
              <div className="field-block compact"><span>Intensity</span><div className="stack-choices">{(['LIGHT','MEDIUM','STRONG'] as const).map((value) => <button key={value} className={intensity === value ? 'active' : ''} onClick={() => setIntensity(value)}>{value.toLowerCase()}</button>)}</div></div>
              <div className="field-block compact"><span>Longevity</span><div className="stack-choices">{(['SHORT','MODERATE','LONG'] as const).map((value) => <button key={value} className={longevity === value ? 'active' : ''} onClick={() => setLongevity(value)}>{value.toLowerCase()}</button>)}</div></div>
            </div>
            <label className="textarea-field"><span>Describe them in your own words</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Elegant, loves warm evenings, soft colours, and meaningful gifts..." maxLength={500} /></label>
            <button className="finder-next sparkle" onClick={submitRecommendation} disabled={busy}><Sparkles /> {busy ? 'Finding the best matches…' : 'Reveal their 3 matches'} <ArrowUpRight /></button>
          </>}

          {stage === 'results' && result && <>
            <span className="finder-step">YOUR CURATED EDIT</span>
            <h2>Three scents for<br /><em>{recipientName}.</em></h2>
            <p className="finder-lead">Choose one to continue. Every option is currently available in PERFUMIA inventory.</p>
            <div className="recommendation-list">
              {result.recommendations.map((item, index) => <button key={item.id} className={`recommendation-card ${selected?.id === item.id ? 'selected' : ''}`} onClick={() => setSelected(item)}>
                <span className="recommendation-rank">0{index + 1}</span>
                <div className="recommendation-art"><PerfumeBottle imageUrl={item.perfume.imageUrl} name={item.perfume.name} /></div>
                <div className="recommendation-copy"><small>{item.perfume.fragranceFamily}</small><h3>{item.perfume.name}</h3><p>{item.reason}</p><span>{item.perfume.notes?.slice(0,3).join(' · ')}</span></div>
                <strong>${Number(item.perfume.price).toFixed(0)}</strong>
                <i><Check /></i>
              </button>)}
            </div>
            <button className="finder-next" onClick={() => selected && setStage('checkout')} disabled={!selected}>Choose {selected?.perfume.name || 'a fragrance'} <ArrowUpRight /></button>
          </>}

          {stage === 'checkout' && selected && <>
            <button className="finder-mini-back" onClick={() => setStage('results')}><ChevronLeft /> Back</button>
            <span className="finder-step">GUEST CHECKOUT · DETAILS</span>
            <h2>Make the gift<br /><em>uniquely yours.</em></h2>
            <div className="checkout-summary"><div className="checkout-bottle"><PerfumeBottle imageUrl={selected.perfume.imageUrl} name={selected.perfume.name} /></div><div><small>{selected.perfume.fragranceFamily}</small><strong>{selected.perfume.name}</strong><span>{selected.perfume.notes?.slice(0,3).join(' · ')}</span></div><b>${Number(selected.perfume.price).toFixed(0)}</b></div>
            <div className="field-grid two"><label><span>Email *</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label><label><span>Phone (optional)</span><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+970…" /></label></div>
            <div className="field-block"><span>Personalized message</span><div className="choice-row three"><button className={messageType === 'TEXT' ? 'active' : ''} onClick={() => setMessageType('TEXT')}>Text</button><button className={messageType === 'VOICE' ? 'active' : ''} onClick={() => setMessageType('VOICE')}>Voice</button><button className={messageType === 'NONE' ? 'active' : ''} onClick={() => setMessageType('NONE')}>None</button></div></div>
            {messageType === 'TEXT' && <label className="textarea-field"><span>Message shown after scanning the box QR</span><textarea value={messageText} onChange={(e) => setMessageText(e.target.value)} placeholder={`A little something chosen just for you, ${recipientName}…`} maxLength={1000} /></label>}
            {messageType === 'VOICE' && <div className="voice-note-info"><Sparkles /><span><strong>Voice selected</strong><small>The order will be created now. Upload/recording belongs in the next checkout step.</small></span></div>}
            <button className="finder-next" onClick={submitOrder} disabled={busy}>{busy ? 'Creating your guest order…' : 'Create guest order'} <ArrowUpRight /></button>
            <p className="payment-note">This creates the order as <b>PENDING_PAYMENT</b>. Stripe payment can be connected on the next checkout screen using your existing payment-intent endpoint.</p>
          </>}

          {stage === 'success' && order && <div className="success-state">
            <div className="success-orb"><Check /></div>
            <span className="finder-step">ORDER CREATED</span>
            <h2>Your gift journey<br /><em>has started.</em></h2>
            <p>The guest order is safely created and ready for payment. Keep the order number for tracking.</p>
            <div className="order-ticket"><span>Order number</span><strong>{order.orderNumber}</strong><small>Status · {order.status.replaceAll('_', ' ')}</small></div>
            {order.trackingPath && <div className="track-hint">Tracking path: <code>{order.trackingPath}</code></div>}
            <button className="finder-next" onClick={close}>Back to PERFUMIA <ArrowUpRight /></button>
          </div>}

          {error && <div className="finder-error">{error}</div>}
        </div>
      </aside>
    </div>
  )
}
