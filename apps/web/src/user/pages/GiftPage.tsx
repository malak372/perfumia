import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { getPublicGift } from '../../shared/api'
import type { PublicGift } from '../../shared/api'

/* Demo is available only on the Vite development server. The real QR routes never use sample content. */
const sampleText =
  'I just wanted to remind you how special you are.\n' +
  'You bring so much light and beauty to everyone around you.\n' +
  'This little gift is a token of my appreciation and love.\n' +
  'I hope it makes you smile every time you wear it. ♡'

type PreviewMode = 'text' | 'voice' | 'both'

function demoGift(mode: PreviewMode): PublicGift {
  return {
    recipientName: 'Maya',
    type: mode === 'voice' ? 'VOICE' : 'TEXT',
    messageText: mode === 'voice' ? null : sampleText,
    audioUrl: mode === 'text' ? null : '/perfumia-demo-voice.mp3',
    brand: 'PERFUMIA',
  }
}

function useGiftData() {
  const { token = '' } = useParams<{ token: string }>()
  const [params] = useSearchParams()
  const isDemo = import.meta.env.DEV && token.toLowerCase() === 'demo'
  const previewMode: PreviewMode = params.get('mode') === 'voice'
    ? 'voice' : params.get('mode') === 'both' ? 'both' : 'text'
  const [gift, setGift] = useState<PublicGift | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    setGift(null)
    setLoading(true)
    setError('')

    if (isDemo) {
      setGift(demoGift(previewMode))
      setLoading(false)
      return () => { mounted = false }
    }
    if (!token.trim()) {
      setError('This gift link is incomplete.')
      setLoading(false)
      return () => { mounted = false }
    }

    getPublicGift(token)
      .then(data => { if (mounted) setGift(data) })
      .catch(() => { if (mounted) setError('This gift is not ready yet. Please check the QR code or try again later.') })
      .finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [token, isDemo, previewMode])
  return { token, gift, loading, error }
}

const petals = Array.from({ length: 22 }, (_, index) => ({
  left: `${(index * 41 + 7) % 100}%`,
  delay: `${(index * 13 % 48) / 10}s`,
  duration: `${9 + (index * 7) % 8}s`,
  size: `${9 + index % 4 * 4}px`,
}))
const sparkles = Array.from({ length: 34 }, (_, index) => ({
  left: `${5 + (index * 37) % 89}%`,
  top: `${12 + (index * 23) % 72}%`,
  delay: `${(index % 12) * .075}s`,
}))

function Atmosphere({ celebrate = false }: { celebrate?: boolean }) {
  return <div className="pf-gift-fx" aria-hidden="true">
    <div className="pf-gift-sparkles">{sparkles.map((sparkle, index) =>
      <i key={index} style={{ left: sparkle.left, top: sparkle.top, animationDelay: sparkle.delay }} />
    )}</div>
    <div className="pf-gift-petals">{petals.map((petal, index) =>
      <i key={index} style={{ left: petal.left, width: petal.size, height: petal.size, animationDelay: petal.delay, animationDuration: petal.duration }} />
    )}</div>
    {celebrate && <div className="pf-gift-celebrate">{sparkles.map((sparkle, index) =>
      <b key={index} style={{ left: sparkle.left, top: sparkle.top, animationDelay: sparkle.delay }} />
    )}</div>}
  </div>
}

function Unavailable({ message }: { message: string }) {
  return <div className="pf-gift-unavailable" role="status">
    <span className="pf-gift-overline">A LITTLE NOTE FROM PERFUMIA</span>
    <h1>The magic is still on its way.</h1>
    <p>{message}</p>
    <Link to="/">Visit PERFUMIA ↗</Link>
  </div>
}

function clock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

const waveHeights = Array.from({ length: 39 }, (_, index) => 8 + (index * 17 + 11) % 26)
function GiftAudio({ src }: { src: string }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [length, setLength] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    setPlaying(false)
    setPosition(0)
    setLength(0)
    setError('')
    return () => { audioRef.current?.pause() }
  }, [src])

  async function toggle() {
    const audio = audioRef.current
    if (!audio) return
    if (!audio.paused) { audio.pause(); return }
    try { await audio.play(); setError('') }
    catch { setError('We could not play the recording. Please try again.') }
  }

  return <div className="pf-gift-audio" aria-label="Voice message">
    <audio ref={audioRef} src={src} preload="metadata"
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onEnded={() => setPlaying(false)} onTimeUpdate={e => setPosition(e.currentTarget.currentTime)}
      onLoadedMetadata={e => setLength(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
      onError={() => setError('The recording is unavailable right now.')} />
    <div className="pf-gift-audio-control">
      <button type="button" className="pf-gift-audio-toggle" onClick={toggle} aria-label={playing ? 'Pause voice message' : 'Play voice message'}>
        {playing ? <span aria-hidden="true">Ⅱ</span> : <span aria-hidden="true">▶</span>}
      </button>
      <div className="pf-gift-wave-wrap">
        <div className={`pf-gift-wave ${playing ? 'is-playing' : ''}`} aria-hidden="true">
          {waveHeights.map((height, index) => <i key={index} style={{ height, animationDelay: `${index * 32}ms` }} />)}
        </div>
        <input aria-label="Seek audio message" type="range" min={0} max={length || 1} step={.1}
          value={Math.min(position, length || 1)} onChange={e => {
            if (audioRef.current && length) audioRef.current.currentTime = Number(e.currentTarget.value)
          }} />
      </div>
      <span className="pf-gift-audio-clock">{clock(position)} / {length ? clock(length) : '--:--'}</span>
    </div>
    {error && <p className="pf-gift-audio-error" role="alert">{error}</p>}
  </div>
}

/** First page: opening photo. The CTA navigates to a genuinely separate route. */
export function GiftPage() {
  const { token, gift, loading, error } = useGiftData()
  const navigate = useNavigate()
  const location = useLocation()
  const [opening, setOpening] = useState(false)

  useEffect(() => { window.scrollTo(0, 0) }, [token])
  function openGift() {
    if (opening || loading || !gift || error) return
    setOpening(true)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(() => {
      navigate({ pathname: `/gift/${encodeURIComponent(token)}/open`, search: location.search })
    }, reduce ? 0 : 470)
  }
  return <main className="pf-gift-page pf-gift-welcome-page">
    <Atmosphere celebrate={opening} />
    <div className="pf-gift-stage">
      <section className="pf-gift-cover" aria-label="A special surprise just for you">
        <img src="/perfumia-gift-cover-art.webp" alt="A PERFUMIA gift opening with a perfume bottle, flowers and floating rose petals" />
        {/* The picture ALREADY includes the visible "Open Your Gift" button.
            Keep one invisible, accessible hit area aligned with that artwork,
            instead of painting a second button over the printed one. */}
        <button className="pf-gift-open-button" type="button" onClick={openGift}
          aria-label={opening ? 'Opening your gift' : loading ? 'Preparing your gift' : 'Open your gift'}
          disabled={loading || !gift || Boolean(error) || opening} />
      </section>
      {error && <Unavailable message={error} />}
    </div>
  </main>
}

/** Second page: text and/or audio loaded from GET /gift/:token, never baked into the artwork. */
export function GiftOpenedPage() {
  const { token, gift, loading, error } = useGiftData()
  const location = useLocation()
  const back = `/gift/${encodeURIComponent(token)}${location.search}`
  useEffect(() => { window.scrollTo(0, 0) }, [token])
  const recipient = gift?.recipientName?.trim() || 'You'
  const text = gift?.messageText?.trim() || ''
  const voice = gift?.audioUrl?.trim() || ''

  return <main className="pf-gift-page pf-gift-message-page">
    <Atmosphere celebrate />
    <div className="pf-gift-stage">
      <section className="pf-gift-message-photo" aria-label="A special message for you">
        <img className="pf-gift-message-background" src="/perfumia-gift-message-art.webp"
          alt="A romantic floral PERFUMIA setting with satin ribbons and a wax-sealed envelope" />
        <Link to={back} className="pf-gift-back-link">← <span>Back</span></Link>
        {loading ? <article className="pf-gift-paper" role="status"><div className="pf-gift-paper-border pf-gift-wait">Opening your little note…</div></article>
          : error ? <article className="pf-gift-paper"><div className="pf-gift-paper-border"><Unavailable message={error} /></div></article>
          : <article className="pf-gift-paper" aria-label="Personal gift message">
            <div className="pf-gift-paper-border">
              <span className="pf-gift-overline">A SPECIAL MESSAGE FOR</span>
              <h1>{recipient}</h1>
              <span className="pf-gift-paper-heart" aria-hidden="true">♥</span>
              {text && <p className="pf-gift-handwritten">{text}</p>}
              {voice && <GiftAudio src={voice} />}
              {!text && !voice && <p className="pf-gift-empty-note">A thoughtful surprise, made especially for you. ♡</p>}
              <span className="pf-gift-ornament" aria-hidden="true">⌁ ♥ ⌁</span>
              {voice && <p className="pf-gift-audio-caption">A special voice message, just for you</p>}
            </div>
          </article>}
        {/* "You Are Special" is printed ONCE inside the background artwork.
            It is a decorative message, not a second overlaid button. */}
      </section>
    </div>
  </main>
}
