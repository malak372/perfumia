import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { resendVerification, verifyEmail } from '../../shared/api'
import { saveSession } from '../../shared/auth'
import { AuthLayout } from '../components/AuthLayout'

const CODE_LENGTH = 6
const RESEND_COOLDOWN_SECONDS = 60

export function UserVerifyEmailPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const [email, setEmail] = useState(params.get('email') || '')
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const inputs = useRef<Array<HTMLInputElement | null>>([])
  const [busy, setBusy] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(location.state?.fromRegistration ? RESEND_COOLDOWN_SECONDS : 0)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const code = digits.join('')

  useEffect(() => {
    if (cooldown <= 0) return
    const timeout = window.setTimeout(() => setCooldown(n => Math.max(0, n - 1)), 1000)
    return () => window.clearTimeout(timeout)
  }, [cooldown])

  function updateDigit(index: number, value: string) {
    const clean = value.replace(/\D/g, '')
    if (!clean) {
      setDigits(prev => prev.map((digit, at) => at === index ? '' : digit))
      return
    }
    if (clean.length > CODE_LENGTH) {
      setError(`Your email code contains ${clean.length} digits, but PERFUMIA requires ${CODE_LENGTH}. The project's Supabase Email OTP Length must be set to 6. Request a new code after that setting is saved.`)
      return
    }
    if (clean.length > 1) {
      setError('')
      const next = [...digits]
      for (let at = 0; at < clean.length && index + at < CODE_LENGTH; at++) next[index + at] = clean[at]
      setDigits(next)
      inputs.current[Math.min(index + clean.length, CODE_LENGTH - 1)]?.focus()
      return
    }
    setError('')
    setDigits(prev => prev.map((digit, at) => at === index ? clean : digit))
    if (index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus()
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      setDigits(prev => prev.map((digit, at) => at === index - 1 ? '' : digit))
      inputs.current[index - 1]?.focus()
    } else if (event.key === 'ArrowLeft' && index > 0) inputs.current[index - 1]?.focus()
    else if (event.key === 'ArrowRight' && index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus()
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '')
    if (!pasted) return
    event.preventDefault()
    if (pasted.length !== CODE_LENGTH) {
      setError(pasted.length > CODE_LENGTH
        ? `That email contains a ${pasted.length}-digit code. The Supabase email OTP setting must be changed to 6 digits; then request a new verification code. Do not use only the first 6 digits.`
        : `Please paste the complete ${CODE_LENGTH}-digit verification code.`)
      return
    }
    setError('')
    setDigits(Array.from({ length: CODE_LENGTH }, (_, at) => pasted[at] || ''))
    inputs.current[Math.min(pasted.length, CODE_LENGTH - 1)]?.focus()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !email.trim()) return
    if (code.length !== CODE_LENGTH) { setError('Please enter the complete 6-digit code.'); return }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const session = await verifyEmail(email.trim().toLowerCase(), code)
      saveSession(session)
      navigate(session.user?.role === 'ADMIN' ? '/admin' : '/', { replace: true, state: { justVerified: true } })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The code could not be verified. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    if (!email.trim() || resending || cooldown > 0) return
    setResending(true)
    setError('')
    setNotice('')
    try {
      await resendVerification(email.trim().toLowerCase())
      setNotice('If your account is awaiting confirmation, a new code will arrive shortly. Check spam too.')
      setCooldown(RESEND_COOLDOWN_SECONDS)
      setDigits(Array(CODE_LENGTH).fill(''))
      inputs.current[0]?.focus()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not resend the code right now.')
    } finally {
      setResending(false)
    }
  }

  return <AuthLayout variant="verify" chapter="CONFIRM YOUR EMAIL" illustrationTitle="A special moment is nearly yours." illustrationDetail="One quick check keeps your gifting memories just where they belong.">
    <header className="pf-auth-heading">
      <div className="pf-auth-mail-emblem" aria-hidden="true"><svg viewBox="0 0 40 40" fill="none"><rect x="5" y="10" width="30" height="21" rx="4" stroke="currentColor" strokeWidth="1.5"/><path d="m7 13 13 10 13-10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/><path d="M20 2v5M15 4l-2 3M25 4l2 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg></div>
      <span className="pf-auth-mini-kicker">CHECK YOUR INBOX</span>
      <h1 className="pf-auth-title">Just one <em>little step.</em></h1>
      <p className="pf-auth-subtitle">Enter the six-digit code from your inbox to activate your PERFUMIA account.</p>
    </header>
    <form className="pf-auth-form" onSubmit={submit}>
      <label className="pf-auth-field"><span>Email receiving the code</span><input autoComplete="email" type="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" /></label>
      <fieldset className="pf-auth-code-group"><legend>Verification code</legend><div className="pf-auth-otp" onPaste={handlePaste}>{digits.map((digit, index) => <input key={index} ref={node => { inputs.current[index] = node }} type="text" inputMode="numeric" pattern="[0-9]" autoComplete={index === 0 ? 'one-time-code' : 'off'} aria-label={`Digit ${index + 1} of ${CODE_LENGTH}`} maxLength={6} value={digit} onChange={event => updateDigit(index, event.target.value)} onKeyDown={event => handleKey(event, index)} />)}</div></fieldset>
      {notice && <div role="status" className="pf-auth-notice pf-auth-notice-success">{notice}</div>}
      {error && <div role="alert" className="pf-auth-notice pf-auth-notice-error">{error}</div>}
      <button className="pf-auth-submit" type="submit" disabled={busy || code.length !== CODE_LENGTH}>{busy ? 'Verifying your email…' : 'Verify & enter PERFUMIA'}<span aria-hidden="true">↗</span></button>
    </form>
    <div className="pf-auth-resend"><span>Didn't get the email?</span><button type="button" onClick={resend} disabled={resending || cooldown > 0 || !email.trim()}>{resending ? 'Sending…' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend verification code'}</button></div>
    <p className="pf-auth-guest">Check spam or junk mail if needed. <Link to="/login">Back to sign in</Link></p>
  </AuthLayout>
}
