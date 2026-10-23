import { useEffect, useMemo, useRef, useState } from 'react'
import { createGuestOrder, createHostedCheckout, suggestPersonalizedMessage, getRecommendations, uploadGiftVoice } from '../../shared/api'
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

// Keep fragrance copy rooted in actual catalog notes, without reusing the same
// generic paragraph for every perfume or implying an unverified wear experience.
const noteDescriptions: { test: RegExp; phrase: string }[] = [
  { test: /pistachio/i, phrase: 'a creamy, gently nutty accent' },
  { test: /vanilla/i, phrase: 'a soft and comforting sweetness' },
  { test: /peach/i, phrase: 'a juicy, sun-ripened fruit character' },
  { test: /citrus|bergamot|lemon|orange|grapefruit|mandarin/i, phrase: 'a fresh, sparkling lift' },
  { test: /rose/i, phrase: 'a romantic floral softness' },
  { test: /jasmine|white floral|tuberose/i, phrase: 'a luminous floral quality' },
  { test: /floral|flower|blossom|peony|violet/i, phrase: 'a delicate floral touch' },
  { test: /amber/i, phrase: 'a warm, resinous richness' },
  { test: /musk/i, phrase: 'a soft and smooth finish' },
  { test: /oud|wood|sandal|cedar/i, phrase: 'a grounded, woody depth' },
  { test: /patchouli/i, phrase: 'an earthy depth' },
  { test: /caramel|chocolate|praline|honey|toffee/i, phrase: 'a delicious, dessert-like richness' },
  { test: /berry|berries|raspberry|strawberry|cherry/i, phrase: 'a lively, fruity sweetness' },
  { test: /apple|pear|fruit/i, phrase: 'a crisp, juicy brightness' },
  { test: /spice|cinnamon|cardamom|pepper/i, phrase: 'a fragrant, spicy warmth' },
  { test: /aquatic|marine|sea|water/i, phrase: 'a refreshing, airy feel' },
]

function naturalJoin(items: string[]): string {
  if (items.length < 2) return items[0] || ''
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`
}

function fragranceIntro(perfume: Perfume): string {
  const notes = Array.from(new Set((perfume.notes || []).map(n => n.trim()).filter(Boolean))).slice(0, 4)
  const family = (perfume.fragranceFamily || '').trim()
  const kind = family.toLowerCase()
  // Use an existing editorial scent description when the catalog provides one.
  // Skip packaging, manufacturing, ingredients and shipping copy.
  const catalog = [perfume.shortDescription, perfume.description].filter(Boolean).join(' ')
  const sentences = catalog.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).filter(sentence =>
    sentence.length >= 40 && sentence.length <= 260 &&
    !/(bottle|packag|spray|product details|collection|travel|manufactur|alcohol|aqua|flammable|ingredient|\bml\b|fl\.?\s?oz|china|warning|external use|volume:|brand:|delivery)/i.test(sentence) &&
    /(scent|fragrance|aroma|notes?|floral|fruit|warm|fresh|sweet|wood|amber|musk|vanilla|citrus|perfume)/i.test(sentence),
  )
  const editorial = sentences.slice(0, 4).join(' ')
  const count = editorial.trim().split(/\s+/).length
  if (count >= 50 && count <= 100) return editorial

  if (notes.length >= 2) {
    const has = (part: RegExp) => notes.some(note => part.test(note))
    const noteText = naturalJoin(notes.slice(0, 3).map(note => note.toLowerCase()))
    // Distinct narrative for familiar note combinations, grounded only in listed notes.
    if (has(/pistachio/i) && has(/vanilla/i))
      return `Creamy pistachio and soft vanilla give this ${kind || 'gourmand'} fragrance its inviting, dessert-inspired personality. The nutty quality of pistachio meets vanilla's gentle sweetness, while ${has(/citrus|bergamot|lemon|orange/i) ? 'a touch of citrus adds a bright, lively contrast to the warmer notes' : 'the other listed notes add contrast to the comforting blend'}. The result suggests a playful yet cozy scent profile: a lovely option to explore for someone drawn to sweet, gourmand fragrances with a little character.`
    if (has(/peach/i) && has(/floral|rose|jasmine|flower/i))
      return `Juicy peach brings a cheerful, fruity sparkle to this ${kind || 'fruity floral'} fragrance, balanced by the gentle softness of floral notes. ${has(/musk/i) ? 'Musk adds a smooth, subtle touch that rounds out the sweeter accents.' : 'The combination keeps the fruit and floral qualities in balance.'} Together, the listed notes suggest a lighthearted and romantic scent personality—bright enough to feel playful, yet soft enough to feel graceful. It is an appealing profile for someone who enjoys fresh fruit with a delicate floral twist.`
    if (has(/amber/i) && has(/floral|rose|jasmine|flower/i))
      return `Warm amber meets delicate floral notes in this ${kind || 'floral amber'} fragrance, creating a contrast between soft petals and a richer, enveloping warmth. ${has(/musk/i) ? 'A touch of musk smooths the composition, lending the blend a gentle, understated finish.' : 'The remaining notes add their own dimension to the floral warmth.'} Rather than leaning entirely fresh or entirely deep, its listed notes suggest an elegant balance of softness and richness. A beautiful scent direction for someone who appreciates classic florals with a warmer side.`
    const details = notes.slice(0, 3).map(note => {
      const impression = noteDescriptions.find(entry => entry.test.test(note))?.phrase
      return impression ? `${note.toLowerCase()} brings ${impression}` : `${note.toLowerCase()} adds another facet`
    })
    const mood = /gourmand|sweet/i.test(kind) ? 'comforting and indulgent' : /fruit/i.test(kind) ? 'bright and inviting' : /floral/i.test(kind) ? 'soft and graceful' : /woody|amber|spicy/i.test(kind) ? 'warm and composed' : /fresh|citrus|aquatic/i.test(kind) ? 'fresh and lively' : 'balanced and expressive'
    return `A ${mood} ${kind || 'fragrance'} built around ${noteText}. ${details.join('; ')}. These elements offer contrasting textures within the fragrance's listed scent profile, giving it a character of its own. For someone choosing a gift, the combination is worth considering for its particular mix of notes—not simply because it belongs to a popular fragrance family.`
  }
  if (notes.length === 1) {
    const impression = noteDescriptions.find(entry => entry.test.test(notes[0]))?.phrase
    return `This ${kind || 'fragrance'} features ${notes[0].toLowerCase()} among its listed notes${impression ? `, bringing ${impression}` : ''}. It is a useful starting point for discovering the fragrance's character, especially if that note is already a favorite. The remaining layers have not been described in our catalog, so we prefer to keep the introduction focused on the details we can confirm.`
  }
  return editorial || `Part of our ${family || 'curated'} fragrance selection, this perfume has not yet been given a detailed scent profile in our catalog. We would rather keep the description accurate than invent notes or promise how it will smell. More fragrance details will help make this choice easier to compare with the others.`
}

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
  const [deliveryMethod, setDeliveryMethod] = useState<'PICKUP' | 'DELIVERY'>('PICKUP')
  const [recipientPhone, setRecipientPhone] = useState('')
  const [deliveryCity, setDeliveryCity] = useState('')
  const [deliveryArea, setDeliveryArea] = useState('')
  const [deliveryStreet, setDeliveryStreet] = useState('')
  const [deliveryBuilding, setDeliveryBuilding] = useState('')
  const [messageType, setMessageType] = useState<'TEXT' | 'VOICE'>('TEXT')
  const [messageText, setMessageText] = useState('')
  const [recordedAudio, setRecordedAudio] = useState<File | null>(null)
  const audioPreviewUrl = useMemo(() => recordedAudio ? URL.createObjectURL(recordedAudio) : '', [recordedAudio])
  useEffect(() => () => { if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl) }, [audioPreviewUrl])
  const [recording, setRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const recorderRef = useRef<MediaRecorder | null>(null)
  useEffect(() => {
    if (!recording) return
    const interval = window.setInterval(() => setRecordSeconds(seconds => seconds + 1), 1000)
    return () => window.clearInterval(interval)
  }, [recording])
  const [payBusy, setPayBusy] = useState(false)
  const [paymentError, setPaymentError] = useState('')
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
  const [suggesting, setSuggesting] = useState(false)
  const [messageSource, setMessageSource] = useState<'AI' | 'TEMPLATE' | null>(null)
  const suggestMessage = async () => {
    setSuggesting(true)
    setError('')
    try {
      const response = await suggestPersonalizedMessage({
        recipientName: recipientName.trim(),
        occasion: occasion || undefined,
        personality: personality || undefined,
        personalStyle: personalStyle || undefined,
        recipientAge: age.trim() ? Number(age) : undefined,
        personalDetails: description.trim() || undefined,
        fragranceFamilies: families,
        fragranceNotes: notes,
        selectedPerfumeName: selected?.perfume.name,
        language: 'en',
      })
      setMessageText(response.message)
      setMessageSource(response.source)
    } catch (e) {
      setError('Could not prepare a suggestion right now. You can write your own message or try again.')
    } finally { setSuggesting(false) }
  }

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
    setEmail(''); setPhone(''); setMessageType('TEXT'); setMessageText(''); setMessageSource(null); setOrder(null)
    setVoiceReady(false); setVoiceError(''); setRecordedAudio(null); setPaymentError(''); setError('')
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
    if (deliveryMethod === 'DELIVERY' &&
        (!recipientName.trim() || !recipientPhone.trim() || !deliveryCity.trim() || !deliveryArea.trim() || !deliveryStreet.trim())) {
      setError('For delivery, enter the recipient phone, city, area and street before continuing to Stripe.'); return
    }
    if (messageType === 'TEXT' && !messageText.trim()) { setError('Please add a personal message.'); return }
    if (messageType === 'VOICE' && !recordedAudio) { setError('Please record or upload a voice message before continuing.'); return }
    setBusy(true); setError(''); setPaymentError('')
    // Keep the saved order in this invocation so a failed Stripe redirect never
    // creates a duplicate order when the customer retries payment.
    let savedOrder = order
    try {
      const created = order || await createGuestOrder({
        preferenceId: result.preferenceId,
        recommendationRunId: result.recommendationRunId,
        selectedPerfumeId: selected.perfume.id,
        source: 'WEB',
        deliveryMethod,
        recipientFullName: deliveryMethod === 'DELIVERY' ? recipientName.trim() : undefined,
        recipientPhone: deliveryMethod === 'DELIVERY' ? recipientPhone.trim() : undefined,
        deliveryCity: deliveryMethod === 'DELIVERY' ? deliveryCity.trim() : undefined,
        deliveryArea: deliveryMethod === 'DELIVERY' ? deliveryArea.trim() : undefined,
        deliveryStreet: deliveryMethod === 'DELIVERY' ? deliveryStreet.trim() : undefined,
        deliveryBuilding: deliveryMethod === 'DELIVERY' ? deliveryBuilding.trim() || undefined : undefined,
        contactEmail: email.trim() || (readSession()?.user.email ?? ''),
        contactPhone: phone.trim() || undefined,
        giftMessageType: messageType,
        messageText: messageType === 'TEXT' ? messageText.trim() : undefined,
      }, result.guestToken)
      savedOrder = created
      setOrder(created)
      if (messageType === 'VOICE' && recordedAudio && !voiceReady) {
        try {
          setVoiceBusy(true)
          await uploadGiftVoice(created.id, recordedAudio, result.guestToken)
          setVoiceReady(true)
          setVoiceError('')
        } catch (uploadError) {
          const reason = uploadError instanceof Error ? uploadError.message : 'Voice upload failed.'
          setVoiceError(reason)
          setError(`Your order was saved, but the voice note could not be uploaded: ${reason} Please retry to finish without creating another order.`)
          return
        } finally { setVoiceBusy(false) }
      }
      // Redirect straight to Stripe. Do not show an intermediate order-success
      // screen or ask the customer to press a second Checkout button.
      await startStripeCheckout(created)
    } catch (e) {
      const message = e instanceof Error ? e.message : 'We couldn’t continue to payment. Please try again.'
      if (savedOrder) {
        // Stripe can fail after the order is saved. Preserve the receipt and
        // offer a retry for the SAME order only in this exceptional case.
        setPaymentError(message)
        setStage('success')
      } else {
        setError(message)
      }
    } finally { setBusy(false) }
  }

  async function startRecording() {
    setVoiceError('')
    setRecordSeconds(0)
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Microphone recording requires HTTPS and a supported browser.')
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      const chunks: BlobPart[] = []
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm'
        const file = new File([new Blob(chunks, { type: mime })], `gift-message.${mime.includes('mp4') ? 'm4a' : 'webm'}`, { type: mime })
        if (file.size > 10 * 1024 * 1024) setVoiceError('Recording exceeds 10 MB. Please record a shorter message.')
        else { setRecordedAudio(file); setVoiceReady(false) }
        stream.getTracks().forEach(track => track.stop())
        setRecording(false)
      }
      recorderRef.current = recorder
      recorder.start()
      setRecording(true)
    } catch (e) { setVoiceError(e instanceof Error ? e.message : 'Microphone permission was denied.') }
  }
  function stopRecording() { recorderRef.current?.stop() }

  async function startStripeCheckout(savedOrder: CreatedOrder) {
    const checkout = await createHostedCheckout(savedOrder.id, result?.guestToken)
    const url = new URL(checkout.url)
    if (url.protocol !== 'https:' || url.hostname !== 'checkout.stripe.com') {
      throw new Error('The server did not return a valid Stripe Checkout link.')
    }
    // Same-tab navigation is supported after async requests and works on mobile.
    window.location.assign(url.toString())
  }

  // This is shown only if the automatic redirect failed. The order is reused.
  async function payNow() {
    if (!order || payBusy) return
    setPayBusy(true); setPaymentError('')
    try {
      await startStripeCheckout(order)
    } catch (e) {
      setPaymentError(e instanceof Error ? e.message : 'Secure Checkout is unavailable. Please retry.')
    } finally { setPayBusy(false) }
  }

  function chooseVoiceFile(file?: File) {
    if (!file) return
    if (file.size > 10 * 1024 * 1024) { setVoiceError('Please choose an audio file smaller than 10 MB.'); return }
    if (!file.size) { setVoiceError('This audio file is empty.'); return }
    setVoiceError('')
    setRecordedAudio(file)
    setVoiceReady(false)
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
            <div className="recommendation-copy"><small>{item.perfume.brand} · {item.perfume.fragranceFamily}</small><h3>{item.perfume.name}</h3><p className="recommendation-description">{fragranceIntro(item.perfume)}</p>{item.perfume.notes?.length > 0 && <p className="recommendation-notes"><b>Scent notes:</b> {item.perfume.notes.slice(0, 4).join(' · ')}</p>}</div><strong>{formatPrice(item.perfume.price)}</strong><i><Check/></i>
          </button>)}</div>
          {result.recommendations?.length === 0 && <div className="finder-no-results"><strong>Let’s try another match.</strong><p>There are no available perfumes within the selected budget at the moment. Try increasing your budget or adjusting your preferences.</p><button className="finder-mini-back" type="button" onClick={() => goTo('profile')}><ChevronLeft/> Adjust budget</button></div>}
          {result.recommendations.length > 0 && result.recommendations.length < 3 && <p className="finder-fineprint">Only {result.recommendations.length} fragrance{result.recommendations.length !== 1 ? 's' : ''} currently meet your budget and available inventory. To see more, try a higher budget or check stock in the admin panel.</p>}
          {result.recommendationEngine.type === 'RULE_BASED' && result.recommendations.length > 0 && <p className="finder-fineprint">These matches use PERFUMIA’s fragrance matching rules.</p>}
          <button className="finder-next" type="button" disabled={!selected} onClick={() => goTo('checkout')}>Personalize this gift <ArrowUpRight/></button>
        </>}

        {stage === 'checkout' && selected && <>
          <button className="finder-mini-back" type="button" onClick={() => goTo('results')}><ChevronLeft/> Back to fragrances</button>
          <span className="finder-step">04 — MAKE IT PERSONAL</span><h2>Finish with <em>a little love.</em></h2>
          <p className="finder-lead">Add your message and contact details to save the order.</p>
          <div className="checkout-summary"><div className="checkout-bottle"><PerfumeMedia imageUrl={selected.perfume.imageUrl} name={selected.perfume.name}/></div><div><small>{selected.perfume.brand}</small><strong>{selected.perfume.name}</strong><span>{selected.perfume.fragranceFamily}</span></div><b>{formatPrice(selected.perfume.price)}</b></div>
          <div className="field-grid two"><label><span>Contact email {isSignedIn ? '(optional)' : '*'}</span><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder={readSession()?.user.email || 'you@example.com'} autoComplete="email"/></label><label><span>Phone (optional)</span><input type="tel" value={phone} onChange={e => setPhone(e.target.value)} maxLength={30} placeholder="+970…"/></label></div>
          <div className="field-block"><span>How should we deliver it?</span><div className="choice-row">
            <button type="button" className={deliveryMethod === 'PICKUP' ? 'active' : ''} onClick={() => setDeliveryMethod('PICKUP')}>Pickup</button>
            <button type="button" className={deliveryMethod === 'DELIVERY' ? 'active' : ''} onClick={() => setDeliveryMethod('DELIVERY')}>Deliver to the recipient</button>
          </div></div>
          {deliveryMethod === 'DELIVERY' && <div className="field-block">
            <span>Recipient delivery details</span>
            <div className="field-grid two">
              <label><span>Recipient phone *</span><input type="tel" value={recipientPhone} onChange={e => setRecipientPhone(e.target.value)} maxLength={30}/></label>
              <label><span>City *</span><input value={deliveryCity} onChange={e => setDeliveryCity(e.target.value)} maxLength={120}/></label>
              <label><span>Area *</span><input value={deliveryArea} onChange={e => setDeliveryArea(e.target.value)} maxLength={120}/></label>
              <label><span>Street *</span><input value={deliveryStreet} onChange={e => setDeliveryStreet(e.target.value)} maxLength={200}/></label>
              <label><span>Building (optional)</span><input value={deliveryBuilding} onChange={e => setDeliveryBuilding(e.target.value)} maxLength={120}/></label>
            </div>
          </div>}
          <div className="field-block"><span>Your personal message</span><div className="choice-row three">{([['TEXT', 'Written note'], ['VOICE', 'Voice note']] as const).map(([v, label]) => <button key={v} type="button" className={messageType === v ? 'active' : ''} onClick={() => setMessageType(v)} aria-pressed={messageType === v}>{label}</button>)}</div></div>
          {messageType === 'TEXT' && <div><label className="textarea-field"><span>Write your own message for {recipientName}</span><textarea maxLength={1000} value={messageText} onChange={e => setMessageText(e.target.value)} placeholder="Write a heartfelt message in your own words…"/></label><div style={{ marginTop: 10, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}><button type="button" disabled={busy || suggesting || !!order} onClick={suggestMessage} style={{ display: 'inline-flex', flex: '0 0 auto', width: 'auto', minHeight: 34, alignItems: 'center', justifyContent: 'center', gap: 7, border: '1px solid #d9b8bc', background: '#fcf7f7', color: '#995169', borderRadius: 8, padding: '7px 11px', fontSize: 12, lineHeight: '18px', cursor: 'pointer' }}><span style={{ width: 15, height: 15, display: 'inline-flex', flexShrink: 0 }}><Sparkles/></span>{suggesting ? 'Preparing your message…' : 'Suggest a Message'}</button><span style={{ color: '#927b80', fontSize: 12 }}>{messageSource === 'AI' ? 'Written with AI · Fully editable' : messageSource === 'TEMPLATE' ? 'Personalized template · Fully editable' : 'Based on your details · Fully editable'}</span></div></div>}
          {messageType === 'VOICE' && <section className="voice-studio" aria-label="Voice message studio">
            <div className="voice-studio-heading">
              <span className="voice-studio-logo" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v4m-4 0h8"/></svg>
              </span>
              <div className="voice-studio-intro">
                <span className="voice-studio-eyebrow">PERFUMIA · VOICE ATELIER</span>
                <h3>A little message, in your own voice.</h3>
                <p>Something she can hear, keep, and remember.</p>
              </div>
            </div>
            <div className={`voice-studio-deck ${recording ? 'is-recording' : ''}`}>
              <div className="voice-studio-deck-head">
                <span className="voice-studio-state"><span className="voice-studio-led" />{recording ? 'Recording live' : recordedAudio ? 'Recording ready' : 'Studio ready'}</span>
                <span className="voice-studio-clock" aria-label="Recording duration">{String(Math.floor(recordSeconds / 60)).padStart(2, '0')}:{String(recordSeconds % 60).padStart(2, '0')}</span>
              </div>
              <div className="voice-studio-wave" aria-hidden="true">
                {Array.from({ length: 34 }, (_, i) => <span key={i} style={{ height: `${9 + ((i * 13 + 7) % 27)}px`, animationDelay: `${(i % 9) * 0.08}s` }} />)}
              </div>
              <div className="voice-studio-main-action">
                <button type="button" className={`voice-studio-primary ${recording ? 'is-stop' : ''}`}
                  disabled={busy || voiceBusy || (!!order && !recording)}
                  onClick={recording ? stopRecording : startRecording}>
                  <span className="voice-studio-action-icon" aria-hidden="true">{recording ? '■' : '●'}</span>
                  {recording ? 'Stop recording' : recordedAudio ? 'Record again' : 'Start recording'}
                </button>
                <small>{recording ? 'Microphone active · tap Stop to finish' : 'Your microphone stays off until you press Record'}</small>
              </div>
            </div>
            <div className="voice-studio-upload-row">
              <label className="voice-studio-upload" aria-label="Choose an audio recording from your device">
                <input type="file" accept="audio/*,.mp3,.m4a,.mp4,.wav,.webm,.ogg" disabled={busy || voiceBusy || recording || !!order}
                  onChange={e => { chooseVoiceFile(e.target.files?.[0]); e.target.value = '' }}/>
                <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4m-4 4 4-4 4 4M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>
                Upload an audio file
              </label>
              <span>MP3, M4A, WAV, WebM or OGG · 10 MB max</span>
            </div>
            {recordedAudio && <div className="voice-studio-playback">
              <div className="voice-studio-playback-label"><strong>Preview your message</strong><small>{recordedAudio.name}</small></div>
              <audio controls preload="metadata" src={audioPreviewUrl} aria-label="Listen to your voice message"/>
              {!order && <button type="button" className="voice-studio-remove" onClick={() => { setRecordedAudio(null); setVoiceReady(false) }}>Remove</button>}
            </div>}
            {voiceBusy && <p className="voice-studio-info" role="status">Saving your voice message securely…</p>}
            {voiceError && <p className="voice-studio-error" role="alert">{voiceError}</p>}
          </section>}
          <button className="finder-next" type="button" disabled={busy || voiceBusy || recording || (messageType === 'VOICE' && !recordedAudio)} onClick={submitOrder}>{busy ? 'Opening Stripe Checkout…' : order ? 'Continue to Stripe' : 'Create order & continue to Stripe'} <ArrowUpRight/></button>
          <p className="payment-note">Your order will be saved first. Stripe opens securely afterward; no payment is taken until you confirm it there.</p>
        </>}

        {stage === 'success' && order && <div className="success-state"><div className="success-orb"><Check/></div><span className="finder-step">ORDER SAVED IN PERFUMIA</span><h2>Made with love. <em>For {recipientName}.</em></h2><p>Your order is saved, but we couldn't open Stripe Checkout automatically. Your payment is still pending; you can retry without placing a new order.</p>
          <div className="order-ticket"><span>Order number</span><strong>{order.orderNumber}</strong><small>Status · {order.status.replaceAll('_', ' ')}</small></div>
          {order.trackingToken && <div className="track-hint">Tracking token: <code>{order.trackingToken}</code></div>}
          {order.trackingToken && <button type="button" className="button button-ghost order-copy" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/?trackingToken=${encodeURIComponent(order.trackingToken || '')}#track`)}>Copy tracking link</button>}
          {messageType === 'VOICE' && voiceReady && <p className="voice-upload-success">✓ Your voice message was saved with your order.</p>}
          <div className="voice-upload"><strong>Stripe Checkout is temporarily unavailable</strong>{paymentError && <p role="alert">{paymentError}</p>}<button type="button" className="finder-next" disabled={payBusy || (messageType === 'VOICE' && !voiceReady)} onClick={payNow}>{payBusy ? 'Redirecting to Stripe…' : 'Retry payment'}</button></div>
          <button type="button" className="finder-next" onClick={close}>Return to the collection <ArrowUpRight/></button>
        </div>}
        {error && <div className="finder-error" role="alert">{error}</div>}
      </div>
    </aside>
  </div>
}
