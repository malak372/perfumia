import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { getCustomerProfile, updateCustomerPreferences, updateCustomerProfile, type CustomerPreferences, type CustomerProfile } from '../../shared/api'
import { readSession, saveSession } from '../../shared/auth'
import { ArrowRight, ArrowUpRight, Bell, Check, Lock, Settings, User } from '../../shared/Icons'
import { AccountShell } from '../components/AccountShell'

type PreferenceKey = 'emailNotifications' | 'pushNotifications' | 'orderUpdates' | 'paymentUpdates' | 'supportUpdates' | 'marketingNotifications'
const preferenceFields: { key: PreferenceKey; label: string; detail: string }[] = [
  { key: 'emailNotifications', label: 'Email notifications', detail: 'Receive important PERFUMIA updates via email.' },
  { key: 'pushNotifications', label: 'Push notifications', detail: 'Save your preference for supported devices (device setup is required).' },
  { key: 'orderUpdates', label: 'Order updates', detail: 'Follow every step of your gift preparation.' },
  { key: 'paymentUpdates', label: 'Payment updates', detail: 'Stay informed about your payment status.' },
  { key: 'supportUpdates', label: 'Support replies', detail: 'Know when our team replies to a request.' },
  { key: 'marketingNotifications', label: 'New collections & inspiration', detail: 'Occasional news and thoughtful gifting ideas.' },
]
const defaults: Required<Pick<CustomerPreferences, PreferenceKey>> = {
  emailNotifications: true, pushNotifications: true, orderUpdates: true,
  paymentUpdates: true, supportUpdates: true, marketingNotifications: false,
}

export function UserSettingsPage() {
  const signedIn = readSession()?.user
  const [profile, setProfile] = useState<CustomerProfile | null>(null)
  const [name, setName] = useState(signedIn?.name ?? '')
  const [preferences, setPreferences] = useState<CustomerPreferences>(defaults)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [savingName, setSavingName] = useState(false)
  const [savingPreferences, setSavingPreferences] = useState(false)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true); setError('')
    getCustomerProfile().then(result => {
      if (!active) return
      setProfile(result)
      setName(result.name ?? '')
      setPreferences({ ...defaults, ...result.settings })
    }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Could not load your account details.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [retry])

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length < 2 || trimmed.length > 80 || savingName) return
    setSavingName(true); setNotice(''); setError('')
    try {
      const updated = await updateCustomerProfile(trimmed)
      setProfile(current => current ? { ...current, name: updated.name ?? trimmed } : updated)
      const session = readSession()
      if (session) saveSession({ ...session, user: { ...session.user, name: updated.name ?? trimmed } })
      setNotice('Your profile was updated successfully.')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save your profile.') }
    finally { setSavingName(false) }
  }

  async function savePreferences() {
    if (savingPreferences) return
    setSavingPreferences(true); setNotice(''); setError('')
    try {
      const saved = await updateCustomerPreferences(preferences)
      setPreferences(current => ({ ...current, ...saved }))
      setNotice('Your notification preferences were saved.')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save your preferences.') }
    finally { setSavingPreferences(false) }
  }

  const displayName = profile?.name || signedIn?.name || 'PERFUMIA member'
  return <AccountShell><div className="pf-account-width pf-account-page pf-settings-page">
    <div className="pf-page-top pf-page-top-editorial"><div><span className="pf-eyebrow"><Settings/> THE DETAILS THAT MAKE IT YOURS</span><h1>Account <em>settings.</em></h1><p>Fine-tune your personal space, and keep everything feeling like you.</p></div><Link className="pf-light-action" to="/">Back to home <ArrowUpRight/></Link></div>
    {notice && <div className="pf-feedback pf-feedback-success" role="status"><Check/>{notice}</div>}
    {error && <div className="pf-feedback pf-feedback-error" role="alert">{error} <button type="button" onClick={() => setRetry(n => n + 1)}>Retry</button></div>}
    <div className="pf-settings-layout">
      <aside className="pf-settings-aside"><div className="pf-settings-avatar" aria-hidden="true">{displayName.slice(0, 1).toUpperCase()}</div><span className="pf-eyebrow">YOUR PERFUMIA PROFILE</span><h2>{displayName}</h2><p>{profile?.email || signedIn?.email || 'Customer account'}</p><div className="pf-settings-aside-rule"/><div className="pf-settings-aside-foot"><span>MEMBER EXPERIENCE</span><strong>Considered, personal, yours.</strong></div></aside>
      <div className="pf-settings-panels">
        <section className="pf-surface pf-settings-section" aria-labelledby="pf-personal-title">
          <div className="pf-setting-heading"><span className="pf-settings-section-icon"><User/></span><div><span className="pf-eyebrow">01 / PERSONAL INFORMATION</span><h2 id="pf-personal-title">Your details</h2><p>How we know and address you at PERFUMIA.</p></div></div>
          {loading ? <div className="pf-loading-skeleton">Loading account details…</div> : <form className="pf-portal-form" onSubmit={saveName}><div className="pf-form-grid"><label><span>FULL NAME</span><input required minLength={2} maxLength={80} autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="Your full name"/></label><label><span>EMAIL ADDRESS</span><input value={profile?.email || signedIn?.email || ''} type="email" readOnly aria-describedby="pf-email-hint"/></label></div><p className="pf-field-hint" id="pf-email-hint">Your email address is linked to your verified login and can't be changed here.</p><div className="pf-settings-save"><button className="pf-primary-action" disabled={savingName || name.trim().length < 2 || name.trim() === (profile?.name ?? '').trim()} type="submit">{savingName ? 'Saving…' : 'Save changes'} <ArrowRight/></button></div></form>}
        </section>
        <section className="pf-surface pf-settings-section" aria-labelledby="pf-preferences-title">
          <div className="pf-setting-heading"><span className="pf-settings-section-icon"><Bell/></span><div><span className="pf-eyebrow">02 / STAY IN THE KNOW</span><h2 id="pf-preferences-title">Notifications</h2><p>Choose what you'd like to hear from us.</p></div></div>
          {loading ? <div className="pf-loading-skeleton">Loading preferences…</div> : <><div className="pf-preferences-list">{preferenceFields.map(field => <label className="pf-preference" key={field.key}><span><strong>{field.label}</strong><small>{field.detail}</small></span><span className="pf-switch"><input type="checkbox" checked={preferences[field.key] ?? defaults[field.key]} onChange={event => setPreferences(value => ({ ...value, [field.key]: event.target.checked }))}/><span className="pf-switch-track"/></span></label>)}</div><div className="pf-settings-save"><button className="pf-primary-action" type="button" disabled={savingPreferences} onClick={savePreferences}>{savingPreferences ? 'Saving…' : 'Save preferences'} <ArrowRight/></button></div></>}
        </section>
        <section className="pf-surface pf-settings-section pf-security-inline"><span className="pf-settings-section-icon"><Lock/></span><div><span className="pf-eyebrow">03 / ACCOUNT SECURITY</span><h2>Password & security</h2><p>Update your password securely with your current password.</p></div><Link className="pf-light-action" to="/security">Change password <ArrowUpRight/></Link></section>
      </div>
    </div>
  </div></AccountShell>
}
