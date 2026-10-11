import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { changeCustomerPassword } from '../../shared/api'
import { ArrowRight, Check, Lock } from '../../shared/Icons'
import { AccountShell } from '../components/AccountShell'

export function UserSecurityPage() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(''); setSuccess('')
    if (next !== confirm) { setError('Your new passwords do not match.'); return }
    if (next === current) { setError('Choose a different password.'); return }
    setBusy(true)
    try {
      const result = await changeCustomerPassword(current, next)
      setSuccess(result.message || 'Password changed successfully.')
      setCurrent(''); setNext(''); setConfirm('')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to change your password.') }
    finally { setBusy(false) }
  }
  return <AccountShell><div className="pf-account-width pf-account-page pf-security-page">
    <div className="pf-page-top"><div><span className="pf-eyebrow"><Lock/> ACCOUNT PROTECTION</span><h1>Your <em>security.</em></h1><p>Keep your PERFUMIA account safe, beautifully and simply.</p></div><Link className="pf-light-action" to="/settings">Back to settings <ArrowRight/></Link></div>
    <div className="pf-security-layout"><section className="pf-surface"><div className="pf-section-top"><div><span className="pf-eyebrow">PASSWORD MANAGEMENT</span><h2>Change password</h2></div></div>
    <p className="pf-security-intro">Enter your current password to securely update it. Changes are saved to your account, not just this browser.</p>
    {success && <p className="pf-feedback pf-feedback-success" role="status"><Check/>{success}</p>}
    {error && <p className="pf-feedback pf-feedback-error" role="alert">{error}</p>}
    <form onSubmit={submit} className="pf-portal-form pf-security-form">
      <label><span>CURRENT PASSWORD</span><input type="password" autoComplete="current-password" required minLength={8} maxLength={72} value={current} onChange={e => setCurrent(e.target.value)}/></label>
      <label><span>NEW PASSWORD</span><input type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={next} onChange={e => setNext(e.target.value)}/></label>
      <label><span>CONFIRM NEW PASSWORD</span><input type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={confirm} onChange={e => setConfirm(e.target.value)}/></label>
      <div className="pf-form-actions"><span>At least 8 characters.</span><button className="pf-primary-action" type="submit" disabled={busy}>{busy ? 'Updating…' : 'Update password'} <ArrowRight/></button></div>
    </form></section><aside className="pf-security-aside"><Lock/><span className="pf-eyebrow">A LITTLE PEACE OF MIND</span><h2>Your account deserves care.</h2><p>PERFUMIA verifies your current password before allowing changes. If you can't remember it, request a secure reset link instead.</p><Link to="/forgot-password">Forgot your password? <ArrowRight/></Link></aside></div>
  </div></AccountShell>
}
