import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { listCustomerNotifications, markAllCustomerNotificationsRead, markCustomerNotificationRead, type CustomerNotification } from '../../shared/api'
import { ArrowRight, Bell, Check, Gift, Message, Qr } from '../../shared/Icons'
import { AccountShell } from '../components/AccountShell'

function relativeDate(value: string) {
  const time = new Date(value)
  return Number.isFinite(time.getTime()) ? time.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
}
function categoryIcon(type: string) { return type === 'ORDER' ? <Gift/> : type === 'PAYMENT' ? <Qr/> : type === 'SUPPORT' ? <Message/> : <Bell/> }
function notificationLink(notification: CustomerNotification) { return notification.type === 'SUPPORT' ? '/complaints' : notification.type === 'PAYMENT' ? '/invoices' : notification.type === 'ORDER' ? '/my-orders' : '/' }

export function UserNotificationsPage() {
  const [items, setItems] = useState<CustomerNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [view, setView] = useState<'all' | 'unread'>('all')
  const [reload, setReload] = useState(0)
  useEffect(() => {
    let live = true
    setLoading(true); setError('')
    listCustomerNotifications().then(data => { if (live) setItems(data) }).catch(reason => { if (live) setError(reason instanceof Error ? reason.message : 'Notifications are unavailable.') }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [reload])
  const unread = items.filter(item => !item.read).length
  const visible = useMemo(() => (view === 'unread' ? items.filter(item => !item.read) : items).sort((a,b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)), [items, view])
  async function markOne(id: string) {
    if (busy) return
    setBusy(id); setError('')
    try { await markCustomerNotificationRead(id); setItems(current => current.map(item => item.id === id ? { ...item, read: true } : item)); window.dispatchEvent(new Event('perfumia-notifications-updated')) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not update notification.') }
    finally { setBusy(null) }
  }
  async function markAll() {
    if (busy || !unread) return
    setBusy('all'); setError('')
    try { await markAllCustomerNotificationsRead(); setItems(current => current.map(item => ({ ...item, read: true }))); window.dispatchEvent(new Event('perfumia-notifications-updated')) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not update notifications.') }
    finally { setBusy(null) }
  }
  return <AccountShell><div className="pf-account-width pf-account-page pf-notifications-page">
    <div className="pf-page-top pf-page-top-editorial"><div><span className="pf-eyebrow"><Bell/> EVERY MOMENT, IN THE KNOW</span><h1>Your <em>notifications.</em></h1><p>A quiet, thoughtful place for all your important PERFUMIA updates.</p></div><Link className="pf-light-action" to="/settings">Notification settings <ArrowRight/></Link></div>
    <div className="pf-notification-summary"><span className="pf-notification-summary-icon"><Bell/></span><div><span className="pf-eyebrow">YOUR INBOX</span><h2>{loading ? 'Checking for updates…' : error ? 'Updates unavailable.' : unread === 0 ? 'All caught up.' : `${unread} unread ${unread === 1 ? 'update' : 'updates'}`}</h2><p>Order milestones, payment updates, and support replies — all in one place.</p></div></div>
    <section className="pf-surface pf-notifications-surface"><div className="pf-section-top"><div><span className="pf-eyebrow">YOUR ACTIVITY</span><h2>Activity feed</h2></div><button className="pf-inline-action" type="button" onClick={markAll} disabled={busy !== null || unread === 0}>Mark all as read <Check/></button></div>
      <div className="pf-tabs" role="group" aria-label="Filter notifications"><button type="button" aria-pressed={view === 'all'} className={view === 'all' ? 'is-active' : ''} onClick={() => setView('all')}>All updates</button><button type="button" aria-pressed={view === 'unread'} className={view === 'unread' ? 'is-active' : ''} onClick={() => setView('unread')}>Unread ({unread})</button></div>
      {error && <div className="pf-feedback pf-feedback-error" role="alert">{error}<button type="button" onClick={() => setReload(n => n + 1)}>Retry</button></div>}
      {loading ? <div className="pf-data-state" role="status">Loading your updates…</div> : error ? <div className="pf-data-state" role="alert">We could not load your notification history. Please retry.</div> : !visible.length ? <div className="pf-data-state"><Bell/><h3>{view === 'unread' ? 'Nothing left unread.' : 'A little peace and quiet.'}</h3><p>We'll keep important updates here when they're available.</p><Link to="/my-orders" className="pf-light-action">Explore my orders <ArrowRight/></Link></div> : <div className="pf-notification-list">{visible.map(item => <article key={item.id} className={`pf-notification-item ${item.read ? '' : 'is-unread'}`}><span className="pf-notification-icon">{categoryIcon(item.type)}</span><div className="pf-notification-content"><div className="pf-notification-meta"><span>{item.type.replaceAll('_', ' ')}</span><span>{relativeDate(item.createdAt)}</span></div><h3>{item.title}</h3><p>{item.message}</p><div className="pf-notification-actions"><Link to={notificationLink(item)}>View related page <ArrowRight/></Link>{!item.read && <button type="button" disabled={busy !== null} onClick={() => markOne(item.id)}>Mark as read <Check/></button>}</div></div>{!item.read && <span className="pf-unread-dot" aria-label="Unread"/>}</article>)}</div>}
    </section>
  </div></AccountShell>
}
