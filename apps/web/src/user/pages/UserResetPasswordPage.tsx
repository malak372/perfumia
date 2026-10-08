import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { resetPassword } from '../../shared/api'
import { AuthLayout } from '../components/AuthLayout'

function recoveryTokenHash(search: string, hash: string) {
  const fragment = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash)
  const query = new URLSearchParams(search)
  if (fragment.get('type') === 'recovery') return fragment.get('token_hash') || ''
  if (query.get('type') === 'recovery') return query.get('token_hash') || ''
  return ''
}

export function UserResetPasswordPage() {
  const location = useLocation()
  const token = recoveryTokenHash(location.search, location.hash)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (password !== confirm) { setError('Passwords do not match.'); return }
    setBusy(true)
    setError('')
    try { await resetPassword(token, password); setSuccess(true); window.history.replaceState(null, '', '/reset-password') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update your password.') }
    finally { setBusy(false) }
  }

  return <AuthLayout variant="reset" chapter="SECURE YOUR ACCOUNT" illustrationTitle="A fresh start, wrapped in possibility.">
    <header className="pf-auth-heading"><span className="pf-auth-mini-kicker">RESET YOUR PASSWORD</span><h1 className="pf-auth-title">Something <em>new.</em></h1><p className="pf-auth-subtitle">Choose a strong password to keep your PERFUMIA account safe.</p></header>
    {success ? <div className="pf-auth-confirm-box" role="status"><span className="pf-auth-confirm-sparkle">✦</span><h2>All set!</h2><p>Your password has been updated. Please sign in with the new one.</p><Link to="/login" className="pf-auth-submit">Go to sign in <span aria-hidden="true">↗</span></Link></div> : !token ? <div className="pf-auth-confirm-box"><h2>Recovery link missing.</h2><p>Open the password recovery link from your email. If it has expired, request a new one.</p><Link to="/forgot-password" className="pf-auth-submit">Request a new link <span aria-hidden="true">↗</span></Link></div> : <form className="pf-auth-form" onSubmit={submit}><label className="pf-auth-field"><span>New password</span><div className="pf-auth-input-wrap"><input type={show ? 'text' : 'password'} minLength={8} maxLength={72} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} required /><button type="button" className="pf-auth-peek" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></div></label><label className="pf-auth-field"><span>Confirm new password</span><input type={show ? 'text' : 'password'} minLength={8} maxLength={72} autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} required /></label>{error && <div role="alert" className="pf-auth-notice pf-auth-notice-error">{error}</div>}<button className="pf-auth-submit" type="submit" disabled={busy}>{busy ? 'Updating password…' : 'Save new password'} <span aria-hidden="true">↗</span></button></form>}
  </AuthLayout>
}
