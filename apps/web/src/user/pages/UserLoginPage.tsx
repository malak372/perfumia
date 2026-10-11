import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { login, signOutAccount } from '../../shared/api'
import { readSession, saveSession } from '../../shared/auth'
import { AuthLayout } from '../components/AuthLayout'

function isUnverifiedError(message: string) {
  return /not verified|verify your email|email_not_confirmed|email not confirmed/i.test(message)
}

export function UserLoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const logoutWarning = (location.state as { logoutWarning?: string } | null)?.logoutWarning
  const [existing, setExisting] = useState(readSession)
  useEffect(() => {
    const sync = () => setExisting(readSession())
    window.addEventListener('perfumia-auth-changed', sync)
    window.addEventListener('storage', sync)
    return () => { window.removeEventListener('perfumia-auth-changed', sync); window.removeEventListener('storage', sync) }
  }, [])
  const [email, setEmail] = useState(existing?.user?.email || '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [needsVerification, setNeedsVerification] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    setNeedsVerification(false)
    try {
      const session = await login(email.trim().toLowerCase(), password)
      saveSession(session)
      navigate(session.user?.role === 'ADMIN' ? '/admin' : '/', { replace: true })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unable to sign in. Please try again.'
      setError(message)
      setNeedsVerification(isUnverifiedError(message))
    } finally {
      setBusy(false)
    }
  }

  if (existing) {
    return <AuthLayout variant="login" illustrationTitle="The loveliest things are worth remembering.">
      <div className="pf-auth-welcome-icon" aria-hidden="true">✦</div>
      <h1 className="pf-auth-title">Lovely to see <em>you.</em></h1>
      <p className="pf-auth-subtitle">You're already signed in as <strong>{existing.user.name || existing.user.email}</strong>.</p>
      <div className="pf-auth-signed-actions">
        <Link className="pf-auth-submit" to={existing.user.role === 'ADMIN' ? '/admin' : '/'}>{existing.user.role === 'ADMIN' ? 'Open admin dashboard' : 'Go to my dashboard'} <span aria-hidden="true">↗</span></Link>
        <button className="pf-auth-text-button" type="button" onClick={async () => {
          const revoked = await signOutAccount()
          navigate('/', { replace: true })
          if (!revoked) window.alert('You have signed out on this device, but server revocation could not be confirmed.')
        }}>Sign out of this account</button>
      </div>
    </AuthLayout>
  }

  return <AuthLayout variant="login" illustrationTitle="Your next beautiful moment awaits." illustrationDetail="Come back to the gifts and moments you've created.">
    <header className="pf-auth-heading">
      <span className="pf-auth-mini-kicker">YOUR PERFUMIA ACCOUNT</span>
      <h1 className="pf-auth-title">Welcome <em>back.</em></h1>
      <p className="pf-auth-subtitle">Sign in to track your orders, view invoices, and pick up where you left off.</p>
    </header>
    {logoutWarning && <div className="pf-auth-notice pf-auth-notice-error" role="status">{logoutWarning}</div>}
    <form className="pf-auth-form" onSubmit={submit}>
      <label className="pf-auth-field"><span>Email address</span><input autoComplete="email" type="email" placeholder="you@example.com" value={email} onChange={event => setEmail(event.target.value)} required maxLength={254} /></label>
      <div className="pf-auth-field">
        <div className="pf-auth-label-line"><label htmlFor="pf-auth-login-password">Password</label><Link to="/forgot-password">Forgot password?</Link></div>
        <div className="pf-auth-input-wrap"><input id="pf-auth-login-password" autoComplete="current-password" type={showPassword ? 'text' : 'password'} placeholder="Enter your password" value={password} onChange={event => setPassword(event.target.value)} required /><button type="button" className="pf-auth-peek" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button></div>
      </div>
      {error && <div role="alert" className="pf-auth-notice pf-auth-notice-error">{error}{needsVerification && <> <Link to={`/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}`}>Verify your email →</Link></>}</div>}
      <button className="pf-auth-submit" type="submit" disabled={busy}>{busy ? 'Signing you in…' : 'Sign in to PERFUMIA'}<span aria-hidden="true">↗</span></button>
    </form>
    <div className="pf-auth-account-options">
      <div className="pf-auth-account-topline"><span className="pf-auth-account-sparkle" aria-hidden="true">✧</span><span>NEW TO PERFUMIA?</span></div>
      <Link className="pf-auth-secondary-action" to="/register">Create your account <span aria-hidden="true">↗</span></Link>
      <p className="pf-auth-guest">Just exploring? <Link to="/">Continue as a guest</Link> — no account needed.</p>
    </div>
  </AuthLayout>
}
