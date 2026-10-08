import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { registerAccount } from '../../shared/api'
import { saveSession } from '../../shared/auth'
import { AuthLayout } from '../components/AuthLayout'

function passwordGrade(password: string) {
  if (!password) return 0
  let score = 0
  if (password.length >= 8) score++
  if (password.length >= 12) score++
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
  if (/\d/.test(password) && /[^\da-z]/i.test(password)) score++
  return Math.max(1, Math.min(4, score))
}

export function UserRegisterPage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const grade = passwordGrade(password)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError('')
    if (name.trim().length < 2) { setError('Please enter a name with at least 2 characters.'); return }
    if (password.length < 8 || password.length > 72) { setError('Your password must be between 8 and 72 characters.'); return }
    if (password !== confirmPassword) { setError('Passwords do not match. Please try again.'); return }
    setBusy(true)
    try {
      const response = await registerAccount({ name: name.trim(), email: email.trim().toLowerCase(), password })
      if (!response.emailConfirmationRequired && response.accessToken && response.refreshToken && response.user) {
        saveSession({ user: response.user, accessToken: response.accessToken, refreshToken: response.refreshToken, expiresAt: response.expiresAt })
        navigate('/my-orders', { replace: true })
      } else {
        navigate(`/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}`, { replace: true, state: { fromRegistration: true } })
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create your account. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return <AuthLayout variant="register" illustrationTitle="Beautiful gifts begin with you." illustrationDetail="Thoughtful gifting, made a little easier every time.">
    <header className="pf-auth-heading">
      <span className="pf-auth-mini-kicker">CREATE YOUR PERFUMIA ACCOUNT</span>
      <h1 className="pf-auth-title">Make it <em>personal.</em></h1>
      <p className="pf-auth-subtitle">Keep your orders and invoices in one place, and make your next gift easier.</p>
    </header>
    <form className="pf-auth-form" onSubmit={submit}>
      <label className="pf-auth-field"><span>Your name</span><input autoComplete="name" placeholder="What should we call you?" type="text" minLength={2} maxLength={80} required value={name} onChange={event => setName(event.target.value)} /></label>
      <label className="pf-auth-field"><span>Email address</span><input autoComplete="email" placeholder="you@example.com" type="email" maxLength={254} required value={email} onChange={event => setEmail(event.target.value)} /></label>
      <label className="pf-auth-field"><span>Create password</span><div className="pf-auth-input-wrap"><input autoComplete="new-password" placeholder="At least 8 characters" minLength={8} maxLength={72} required type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} /><button type="button" className="pf-auth-peek" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button></div></label>
      <div className="pf-auth-strength" aria-label={`Password strength: ${['not set', 'weak', 'fair', 'good', 'strong'][grade]}`}><div className="pf-auth-strength-bars">{[1,2,3,4].map(n => <span key={n} className={grade >= n ? `is-active grade-${grade}` : ''} />)}</div><small>{password ? `${['','Weak','Fair','Good','Strong'][grade]} password` : '8–72 characters · a longer mix is safer'}</small></div>
      <label className="pf-auth-field"><span>Confirm password</span><input autoComplete="new-password" placeholder="Repeat your password" minLength={8} maxLength={72} type={showPassword ? 'text' : 'password'} required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} /></label>
      {error && <div className="pf-auth-notice pf-auth-notice-error" role="alert">{error}</div>}
      <button className="pf-auth-submit" type="submit" disabled={busy}>{busy ? 'Creating your account…' : 'Create my account'}<span aria-hidden="true">↗</span></button>
    </form>
    <p className="pf-auth-switch">Already have an account? <Link to="/login">Sign in <span aria-hidden="true">↗</span></Link></p>
    <div className="pf-auth-email-tip" role="note"><span aria-hidden="true">✉</span>We'll email you a 6-digit code to verify your address.</div>
  </AuthLayout>
}
