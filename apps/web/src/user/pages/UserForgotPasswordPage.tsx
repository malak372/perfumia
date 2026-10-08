import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { forgotPassword } from '../../shared/api'
import { AuthLayout } from '../components/AuthLayout'

export function UserForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await forgotPassword(email.trim().toLowerCase())
      setSent(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Please try again shortly.')
    } finally { setBusy(false) }
  }

  return <AuthLayout variant="forgot" chapter="ACCOUNT RECOVERY" illustrationTitle="Every story deserves another beautiful chapter.">
    <header className="pf-auth-heading">
      <span className="pf-auth-mini-kicker">YOUR ACCOUNT, SAFELY RECOVERED</span>
      <h1 className="pf-auth-title">Find your way <em>back.</em></h1>
      <p className="pf-auth-subtitle">Forgot your password? Enter your email and we'll send recovery instructions, if an account exists.</p>
    </header>
    {sent ? <div className="pf-auth-confirm-box" role="status"><span className="pf-auth-confirm-sparkle" aria-hidden="true">✉</span><h2>Check your inbox.</h2><p>If an account exists for <strong>{email}</strong>, recovery instructions are on their way.</p><Link className="pf-auth-submit" to="/login">Back to sign in <span aria-hidden="true">↗</span></Link></div> : <form className="pf-auth-form" onSubmit={submit}><label className="pf-auth-field"><span>Your email address</span><input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required placeholder="you@example.com" /></label>{error && <div className="pf-auth-notice pf-auth-notice-error" role="alert">{error}</div>}<button className="pf-auth-submit" disabled={busy}>{busy ? 'Sending…' : 'Send recovery instructions'} <span aria-hidden="true">↗</span></button></form>}
    {!sent && <p className="pf-auth-switch">Remembered your password? <Link to="/login">Sign in</Link></p>}
  </AuthLayout>
}
