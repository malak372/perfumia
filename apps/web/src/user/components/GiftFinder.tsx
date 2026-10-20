import { useEffect, useMemo, useState } from 'react'
import { createGuestOrder, getRecommendations, uploadGiftVoice } from '../../shared/api'
import { readSession } from '../../shared/auth'
import type { CreatedOrder, Perfume, RecommendationItem, RecommendationResponse } from '../../shared/types'
import { ArrowUpRight, Check, ChevronLeft, Sparkles, X } from '../../shared/Icons'
import { PerfumeMedia } from '../../shared/PerfumeMedia'

interface Props { open: boolean; onClose: () => void; perfumes: Perfume[] }
type Stage = 'profile' | 'scent' | 'results' | 'checkout' | 'success'

const occasions = [
  { value: 'Birthday', label: 'Birthday', hint: 'A day worth celebrating' },
  { value: 'Anniversary', label: 'Anniversary', hint: 'A meaningful moment' },
  { value: 'Thank you', label: 'Thank you', hint: 'A thoughtful gesture' },
  { value: 'Just because', label: 'Just because', hint: 'A lovely surprise' },
] as const
const personalities = [
  { value: 'calm', label: 'Calm & gentle', hint: 'Thoughtful, peaceful, kind' },
  { value: 'confident', label: 'Bold & confident', hint: 'Adventurous, self-assured' },
  { value: 'elegant', label: 'Elegant & sophisticated', hint: 'Refined, graceful' },
  { value: 'cheerful', label: 'Cheerful & energetic', hint: 'Bright, playful, lively' },
] as const
const styles = [
  { value: 'classic', label: 'Classic & timeless', hint: 'Polished, traditional style' },
  { value: 'minimal', label: 'Simple & minimal', hint: 'Understated, effortless style' },
  { value: 'modern', label: 'Modern & trendy', hint: 'Fresh, contemporary style' },
  { value: 'expressive', label: 'Creative & expressive', hint: 'Distinctive, playful style' },
] as const
const progress: Record<Stage, number> = { profile: 20, scent: 42, results: 64, checkout: 86, success: 100 }
const formatPrice = (value: number | string) => `$${Number(value).toFixed(2)}`

function ChoiceGrid({ items, value, onChoose, className = '' }: {
  items: readonly { value: string; label: string; hint?: string }[]
  value: string | undefined
  onChoose: (next: string | undefined) => void
  className?: string
}) {
  return <div className={`finder-choice-grid ${className}`}>
    {items.map(item => <button type="button" key={item.value}
      aria-pressed={value === item.value}
      className={`finder-choice-card ${value === item.value ? 'is-selected' : ''}`}
      onClick={() => onChoose(value === item.value ? undefined : item.value)}>
      <span className="finder-choice-icon">{value === item.value ? <Check /> : <span />}</span>
      <span className="finder-choice-text"><strong>{item.label}</strong>{item.hint && <small>{item.hint}</small>}</span>
    </button>)}
  </div>
}

export function GiftFinder({ open, onClose, perfumes }: Props) {
  const [stage, setStage] = useState<Stage>('profile')
  const [recipientName, setRecipientName] = useState('')
  const [age, setAge] = useState('')
  const [occasion, setOccasion] = useState<string>()
  const [personality, setPersonality] = useState<string>()
  const [tastePath, setTastePath] = useState<'know' | 'discover' | null>(null)
  const [personalStyle, setPersonalStyle] = useState<string>()
  const [avoidScents, setAvoidScents] = useState('')
  const [budget, setBudget] = useState(90)
  const [notes, setNotes] = useState<string[]>([])
  const [families, setFamilies] = useState<string[]>([])
  const [description, setDescription] = useState('')
  const [result, setResult] = useState<RecommendationResponse | null>(null)
  const [selected, setSelected] = useState<RecommendationItem | null>(null)
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [messageType, setMessageType] = useState<'NONE' | 'TEXT' | 'VOICE'>('TEXT')
  const [messageText, setMessageText] = useState('')
  const [order, setOrder] = useState<CreatedOrder | null>(null)
  const [voiceReady, setVoiceReady] = useState(false)
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [voiceError, setVoiceError] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Offer only real families and notes from PERFUMIA's catalog. These exact values
  // can be matched by the server's deterministic fallback as well as by its AI model.
  const familyOptions = useMemo(() => {
    const values = perfumes.filter(p => p.active !== false && p.inStock !== false)
      .map(p => p.fragranceFamily?.trim()).filter((s): s is string => !!s)
    return Array.from(new Set(values)).slice(0, 12)
  }, [perfumes])
  const noteOptions = useMemo(() => {
    const counts = new Map<string, number>()
    perfumes.filter(p => p.active !== false && p.inStock !== false).forEach(p =>
      (p.notes || []).forEach(note => {
        const value = note.trim()
        if (value) counts.set(value, (counts.get(value) || 0) + 1)
      }),
    )
    return Array.from(counts, ([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 18).map(item => item.name)
  }, [perfumes])
  const maxBudget = useMemo(() => Math.max(250, Math.ceil(Math.max(0, ...perfumes.map(p => Number(p.price) || 0)) / 25) * 25), [perfumes])
  const isSignedIn = readSession()?.user.role === 'USER'

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const keydown = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy && !voiceBusy) onClose() }
    document.addEventListener('keydown', keydown)
    return () => { document.body.style.overflow = previous; document.removeEventListener('keydown', keydown) }
  }, [open, onClose, busy, voiceBusy])

  const toggle = (item: string, current: string[], setter: (value: string[]) => void) =>
    setter(current.includes(item) ? current.filter(v => v !== item) : [...current, item])
  const goTo = (next: Stage) => { setError(''); setStage(next) }
  const reset = () => {
    setStage('profile'); setRecipientName(''); setAge(''); setOccasion(undefined); setPersonality(undefined); setTastePath(null); setPersonalStyle(undefined); setAvoidScents('')
    setBudget(90); setNotes([]); setFamilies([]); setDescription(''); setResult(null); setSelected(null)
    setEmail(''); setPhone(''); setMessageType('TEXT'); setMessageText(''); setOrder(null)
    setVoiceReady(false); setVoiceError(''); setError('')
  }
  const close = () => { if (busy || voiceBusy) return; onClose(); reset() }
  const continueToScent = () => {
    if (!recipientName.trim()) { setError('Please add the recipient’s name to continue.'); return }
    if (age && (!Number.isInteger(Number(age)) || Number(age) < 1 || Number(age) > 120)) {
      setError('Please enter an age between 1 and 120, or leave it blank.'); return
    }
    if (!Number.isFinite(budget) || budget < 1) { setError('Please choose a valid budget.'); return }
    goTo('scent')
  }

  async function submitRecommendation() {
    setBusy(true); setError('')
    try {
      const extra = [
        occasion && `Gift occasion: ${occasion}.`,
        tastePath === 'discover' && 'The gift buyer does not know the recipient’s fragrance preferences. Do not assume they like particular notes or fragrance families.',
        tastePath === 'discover' && personality && `Recipient personality (a loose gifting cue, not a known fragrance preference): ${personalities.find(p => p.value === personality)?.label || personality}.`,
        tastePath === 'discover' && personalStyle && `Recipient personal style (a loose gifting cue): ${styles.find(p => p.value === personalStyle)?.label || personalStyle}.`,
        tastePath === 'know' && avoidScents.trim() && `Recipient dislikes these scents: ${avoidScents.trim()}.`,
        description.trim() && `Other known details: ${description.trim()}.`,
      ].filter(Boolean).join(' ').slice(0, 500)
      const response = await getRecommendations({
        recipientName: recipientName.trim(),
        age: age.trim() ? Number(age) : undefined,
        budget,
        fragrancePreferences: tastePath === 'know' ? families.slice(0, 20) : [],
        preferredNotes: tastePath === 'know' ? notes.slice(0, 20) : [],
        description: extra || undefined,
      })
      setResult(response)
      setSelected(response.recommendations?.[0] || null)
      setStage('results')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Recommendations are unavailable right now. Check the API connection and try again.')
    } finally { setBusy(false) }
  }

  async function submitOrder() {
    if (!result || !selected || (!isSignedIn && !result.guestToken)) {
      setError('Your recommendation session expired. Please start again.'); return
    }
    if (!email.trim() && !isSignedIn) { setError('An email address is required for guest orders.'); return }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Please enter a valid email address.'); return }
    if (messageType === 'TEXT' && !messageText.trim()) { setError('Please write a message, or choose No message.'); return }
    setBusy(true); setError('')
    try {
      const created = await createGuestOrder({
        preferenceId: result.preferenceId,
        recommendationRunId: result.recommendationRunId,
        selectedPerfumeId: selected.perfume.id,
        source: 'WEB',
        contactEmail: email.trim() || (readSession()?.user.email ?? ''),
        contactPhone: phone.trim() || undefined,
        giftMessageType: messageType,
        messageText: messageType === 'TEXT' ? messageText.trim() : undefined,
      }, result.guestToken)
      setOrder(created); setStage('success')
    } catch (e) { setError(e instanceof Error ? e.message : 'We couldn’t create your order. Please try again.') }
    finally { setBusy(false) }
  }

  async function uploadVoice(file?: File) {
    if (!order || !file) return
    if (file.size > 10 * 1024 * 1024) { setVoiceError('Please choose an audio file smaller than 10 MB.'); return }
    setVoiceBusy(true); setVoiceError('')
    try { await uploadGiftVoice(order.id, file, result?.guestToken); setVoiceReady(true) }
    catch (e) { setVoiceError(e instanceof Error ? e.message : 'Could not upload the voice note.') }
    finally { setVoiceBusy(false) }
  }

  if (!open) return null
  const stageTitles: Record<Stage, string> = {
    profile: 'The person & the moment', scent: 'Their fragrance personality',
    results: 'Your fragrance edit', checkout: 'A personal finishing touch', success: 'Your gift journey begins',
  }
  return <div className="finder-overlay finder-premium" role="dialog" aria-modal="true" aria-label="PERFUMIA gift concierge">
    <button type="button" className="finder-backdrop" onClick={close} aria-label="Close gift finder" />
    <div className="finder-editorial" aria-hidden="true">
      <span className="finder-editorial-kicker">THE ART OF THOUGHTFUL GIFTING</span>
      <h2>Made for <em>someone special.</em></h2>
      <p>A beautiful scent, chosen with care. A personal message, remembered long after the gift is opened.</p>
      <div className="finder-editorial-badges"><span><b>♧</b>Curated<br/>scents</span><span><b>✉</b>Personal<br/>messages</span></div>
      <span className="finder-hero-signature">More than a fragrance<br/><em>A feeling.</em></span>
    </div>
    <aside className="finder-panel">
      <div className="finder-topbar">
        <div><span><strong>PERFUMIA STUDIO</strong><small>Your personal fragrance concierge</small></span></div>
        <button type="button" className="finder-close" onClick={close} aria-label="Close" disabled={busy || voiceBusy}><X/></button>
      </div>
      <div className="finder-progress" aria-label={`${progress[stage]}% complete`}><span style={{ width: `${progress[stage]}%` }}/></div>
      <div className="finder-stage-line"><span>{stageTitles[stage]}</span><span>STEP {stage === 'profile' ? '01' : stage === 'scent' ? '02' : stage === 'results' ? '03' : stage === 'checkout' ? '04' : '05'} / 05</span></div>
      <div className="finder-content">
        {stage === 'profile' && <>
          <span className="finder-step">01 — A LITTLE ABOUT THEM</span>
          <h2>Every beautiful gift <em>starts with a person.</em></h2>
          <p className="finder-lead">Tell us who you are celebrating and what you would like to spend. We will take care of the scent details next.</p>
          <div className="finder-section-label"><strong>01 / The recipient</strong><small>Just the essentials</small></div>
          <div className="field-grid two finder-basic-fields">
            <label><span>Recipient’s name <b>*</b></span><input autoFocus value={recipientName} onChange={e => setRecipientName(e.target.value)} maxLength={80} autoComplete="off" /></label>
            <label><span>Age <small>(optional)</small></span><input type="number" min="1" max="120" value={age} onChange={e => setAge(e.target.value)} inputMode="numeric" /></label>
          </div>
          <div className="finder-section-label"><strong>02 / What are we celebrating?</strong><small>Optional</small></div>
          <ChoiceGrid items={occasions} value={occasion} onChoose={setOccasion} />
          <div className="finder-section-label"><strong>03 / Your perfume budget</strong><small>Maximum fragrance price</small></div>
          <div className="finder-budget-card">
            <div className="finder-budget-head"><span>Up to</span><label aria-label="Budget in US dollars"><span>$</span><input type="number" min="1" max={maxBudget} value={budget} onChange={e => setBudget(Number(e.target.value))} /></label></div>
            <input className="finder-budget-range" aria-label="Maximum perfume budget" type="range" min="1" max={maxBudget} step="1" value={Math.max(1, Math.min(maxBudget, budget || 1))} onChange={e => setBudget(Number(e.target.value))} />
            <div className="finder-budget-scale"><span>$1</span><span>${maxBudget}</span></div>
          </div>
          <button className="finder-next" type="button" onClick={continueToScent}>Next: Discover their scent <ArrowUpRight/></button>
          <p className="finder-fineprint">Their name is used for the gift. Age and occasion are completely optional.</p>
        </>}

        {stage === 'scent' && <>
          <button className="finder-mini-back" type="button" onClick={() => goTo('profile')}><ChevronLeft/> Back to the recipient</button>
          <span className="finder-step">02 — FIND THEIR SCENT</span>
          <h2>Let's find <em>their fragrance.</em></h2>
          <p className="finder-lead">You don't need to be a perfume expert. Tell us what you know about the person receiving your gift.</p>
          <div className="finder-scent-choice-box"><div className="finder-section-label"><strong>01. Do you know their fragrance taste?</strong><small>Choose a path</small></div>
          <ChoiceGrid items={[
            { value: 'know', label: 'I know their taste', hint: 'I know some scents they enjoy' },
            { value: 'discover', label: 'Help me discover', hint: "I'm not sure what they like" },
          ]} value={tastePath || undefined} onChoose={value => {
            setTastePath(value === 'know' || value === 'discover' ? value : null)
          }} /></div>
          {tastePath === 'know' && <>
            <div className="finder-section-label"><strong>02 / Which scents do they enjoy?</strong><small>Choose any you know</small></div>
            <div className="finder-scent-group"><span className="finder-group-title">Fragrance families in our collection</span>
              <div className="chip-row">{familyOptions.length ? familyOptions.map(family => <button type="button" key={family} aria-pressed={families.includes(family)} className={families.includes(family) ? 'active' : ''} onClick={() => toggle(family, families, setFamilies)}>{families.includes(family) && <Check/>}{family}</button>) : <p className="finder-muted">Families will appear here when perfumes are available in the catalog.</p>}</div>
            </div>
            <div className="finder-scent-group"><span className="finder-group-title">Notes from available fragrances</span>
              <div className="chip-row">{noteOptions.length ? noteOptions.map(note => <button type="button" key={note} aria-pressed={notes.includes(note)} className={notes.includes(note) ? 'active' : ''} onClick={() => toggle(note, notes, setNotes)}>{notes.includes(note) && <Check/>}{note}</button>) : <p className="finder-muted">Fragrance notes will appear when the collection is stocked.</p>}</div>
            </div>
            <label className="textarea-field finder-remarks"><span>Any scents they dislike? <small>(optional)</small></span><textarea maxLength={180} rows={2} value={avoidScents} onChange={e => setAvoidScents(e.target.value)} placeholder="e.g. Very sweet or heavy scents" /></label>
            <label className="textarea-field finder-remarks"><span>Anything else you know? <small>(optional)</small></span><textarea maxLength={220} rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g. Their favorite perfume or scent" /></label>
          </>}
          {tastePath === 'discover' && <>
            <p className="finder-lead">That's perfectly fine. A few details can help us suggest thoughtful gift options. These are clues, not guarantees of their fragrance taste.</p>
            <div className="finder-section-label"><strong>02 / How would you describe their personality?</strong><small>Optional</small></div>
            <ChoiceGrid items={personalities} value={personality} onChoose={setPersonality}/>
            <div className="finder-section-label"><strong>03 / How would you describe their style?</strong><small>Optional</small></div>
            <ChoiceGrid items={styles} value={personalStyle} onChoose={setPersonalStyle}/>
            <label className="textarea-field finder-remarks"><span>Anything else about them? <small>(optional)</small></span><textarea maxLength={220} rows={2} value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g. They love elegant, understated gifts" /></label>
            <p className="finder-fineprint">Not sure about an answer? Skip it. We'll still suggest up to three in-stock perfumes within your budget.</p>
          </>}
          <button className="finder-next sparkle" type="button" disabled={busy || !tastePath} onClick={submitRecommendation}><Sparkles/> {busy ? 'Finding their fragrances…' : 'Find their perfume matches'} <ArrowUpRight/></button>
          <p className="finder-fineprint">Up to three suggestions, selected from the available catalog within your budget. These are suggestions, not a guarantee of personal taste. Stated dislikes are provided as guidance, not strict exclusions.</p>
        </>}

        {stage === 'results' && result && <>
          <button className="finder-mini-back" type="button" onClick={() => goTo('scent')}><ChevronLeft/> Refine your preferences</button>
          <span className="finder-step">03 — YOUR PERFUMIA EDIT</span><h2>Beautifully chosen <em>for {recipientName}.</em></h2>
          <p className="finder-lead">Here are the closest matches from our current inventory. Choose the fragrance that feels just right.</p>
          <div className="recommendation-list">{result.recommendations?.map((item, index) => <button type="button" key={item.id} className={`recommendation-card ${selected?.id === item.id ? 'selected' : ''}`} onClick={() => setSelected(item)} aria-pressed={selected?.id === item.id}>
            <span className="recommendation-rank">0{index + 1}</span><div className="recommendation-art"><PerfumeMedia imageUrl={item.perfume.imageUrl} name={item.perfume.name}/></div>
            <div className="recommendation-copy"><small>{item.perfume.brand} · {item.perfume.fragranceFamily}</small><h3>{item.perfume.name}</h3><p>{item.reason}</p><span>{item.perfume.notes?.slice(0, 3).join(' · ')}</span></div><strong>{formatPrice(item.perfume.price)}</strong><i><Check/></i>
          </button>)}</div>
          {result.recommendations?.length === 0 && <div className="finder-no-results"><strong>Let’s try another match.</strong><p>There are no available perfumes within the selected budget at the moment. Try increasing your budget or adjusting your preferences.</p><button className="finder-mini-back" type="button" onClick={() => goTo('profile')}><ChevronLeft/> Adjust budget</button></div>}
          {result.recommendationEngine.type === 'RULE_BASED' && result.recommendations.length > 0 && <p className="finder-fineprint">These matches use PERFUMIA’s fragrance matching rules.</p>}
          <button className="finder-next" type="button" disabled={!selected} onClick={() => goTo('checkout')}>Personalize this gift <ArrowUpRight/></button>
        </>}

        {stage === 'checkout' && selected && <>
          <button className="finder-mini-back" type="button" onClick={() => goTo('results')}><ChevronLeft/> Back to fragrances</button>
          <span className="finder-step">04 — MAKE IT PERSONAL</span><h2>Finish with <em>a little love.</em></h2>
          <p className="finder-lead">Add your message and contact details to save the order.</p>
          <div className="checkout-summary"><div className="checkout-bottle"><PerfumeMedia imageUrl={selected.perfume.imageUrl} name={selected.perfume.name}/></div><div><small>{selected.perfume.brand}</small><strong>{selected.perfume.name}</strong><span>{selected.perfume.fragranceFamily}</span></div><b>{formatPrice(selected.perfume.price)}</b></div>
          <div className="field-grid two"><label><span>Contact email {isSignedIn ? '(optional)' : '*'}</span><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder={readSession()?.user.email || 'you@example.com'} autoComplete="email"/></label><label><span>Phone (optional)</span><input type="tel" value={phone} onChange={e => setPhone(e.target.value)} maxLength={30} placeholder="+970…"/></label></div>
          <div className="field-block"><span>Your personal message</span><div className="choice-row three">{([['TEXT', 'Written note'], ['VOICE', 'Voice note'], ['NONE', 'No message']] as const).map(([v, label]) => <button key={v} type="button" className={messageType === v ? 'active' : ''} onClick={() => setMessageType(v)} aria-pressed={messageType === v}>{label}</button>)}</div></div>
          {messageType === 'TEXT' && <label className="textarea-field"><span>Your message for {recipientName}</span><textarea maxLength={1000} value={messageText} onChange={e => setMessageText(e.target.value)} placeholder={`Something lovely just for you, ${recipientName}…`}/></label>}
          {messageType === 'VOICE' && <div className="voice-note-info"><Sparkles/><span><strong>Voice note</strong><small>After creating the order, upload your recording (up to 10 MB). It will be saved to the backend.</small></span></div>}
          <button className="finder-next" type="button" disabled={busy} onClick={submitOrder}>{busy ? 'Saving your order…' : 'Create order'} <ArrowUpRight/></button>
          <p className="payment-note">Creating an order does not charge a payment. Your order will be pending payment.</p>
        </>}

        {stage === 'success' && order && <div className="success-state"><div className="success-orb"><Check/></div><span className="finder-step">ORDER SAVED IN PERFUMIA</span><h2>Made with love. <em>For {recipientName}.</em></h2><p>Your order is created and awaiting payment. Please save the tracking details below.</p>
          <div className="order-ticket"><span>Order number</span><strong>{order.orderNumber}</strong><small>Status · {order.status.replaceAll('_', ' ')}</small></div>
          {order.trackingToken && <div className="track-hint">Tracking token: <code>{order.trackingToken}</code></div>}
          {order.trackingToken && <button type="button" className="button button-ghost order-copy" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/?trackingToken=${encodeURIComponent(order.trackingToken || '')}#track`)}>Copy tracking link</button>}
          {messageType === 'VOICE' && <div className="voice-upload"><label><span>Upload your voice message</span><input type="file" accept="audio/*,.mp3,.m4a,.wav,.webm,.ogg" disabled={voiceBusy || voiceReady} onChange={e => uploadVoice(e.target.files?.[0])}/></label>{voiceBusy && <p>Uploading recording…</p>}{voiceReady && <p className="voice-upload-success">✓ Your recording is saved with this gift.</p>}{voiceError && <p className="finder-error" role="alert">{voiceError}</p>}</div>}
          <p className="payment-note">Payment is a separate step and has not been completed yet.</p>
          <button type="button" className="finder-next" onClick={close}>Return to the collection <ArrowUpRight/></button>
        </div>}
        {error && <div className="finder-error" role="alert">{error}</div>}
      </div>
    </aside>
  </div>
}
