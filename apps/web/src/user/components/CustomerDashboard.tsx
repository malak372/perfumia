import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { listCustomerNotifications, listSupportTickets, listUserOrders } from '../../shared/api'
import { readSession } from '../../shared/auth'
import { ArrowRight, ArrowUpRight, Bag, Bell, Box, Gift, Heart, Message, Qr, Sparkles } from '../../shared/Icons'
import type { TrackingOrder } from '../../shared/types'

const closed = (status: string) => ['COMPLETED', 'FAILED', 'CANCELLED'].includes(status.toUpperCase())
const dateText = (value: string) => {
  const d = new Date(value)
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—'
}

export function CustomerDashboard({ onOpenFinder }: { onOpenFinder: () => void }) {
  const [name, setName] = useState(readSession()?.user.name?.trim().split(/\s+/)[0] || 'there')
  const [orders, setOrders] = useState<TrackingOrder[]>([])
  const [unread, setUnread] = useState<number | null>(null)
  const [openTickets, setOpenTickets] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  useEffect(() => {
    const sync = () => setName(readSession()?.user.name?.trim().split(/\s+/)[0] || 'there')
    window.addEventListener('perfumia-auth-changed', sync)
    return () => window.removeEventListener('perfumia-auth-changed', sync)
  }, [])
  useEffect(() => {
    let mounted = true
    setLoading(true); setError('')
    listUserOrders().then(value => { if (mounted) setOrders(value) })
      .catch(reason => { if (mounted) setError(reason instanceof Error ? reason.message : 'Your orders are unavailable right now.') })
      .finally(() => { if (mounted) setLoading(false) })
    listCustomerNotifications().then(value => { if (mounted) setUnread(value.filter(item => !item.read).length) })
      .catch(() => { if (mounted) setUnread(null) })
    listSupportTickets().then(value => { if (mounted) setOpenTickets(value.filter(item => !['RESOLVED', 'CLOSED'].includes(item.status)).length) })
      .catch(() => { if (mounted) setOpenTickets(null) })
    return () => { mounted = false }
  }, [reload])
  useEffect(() => {
    const sync = () => setReload(n => n + 1)
    window.addEventListener('perfumia-orders-updated', sync)
    window.addEventListener('perfumia-notifications-updated', sync)
    return () => { window.removeEventListener('perfumia-orders-updated', sync); window.removeEventListener('perfumia-notifications-updated', sync) }
  }, [])
  const recent = useMemo(() => [...orders].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 3), [orders])
  const active = orders.filter(order => !closed(order.status)).length
  const completed = orders.filter(order => order.status.toUpperCase() === 'COMPLETED').length

  return <section className="pf-next-dashboard" aria-labelledby="pf-next-title">
    <div className="pf-next-container">
      <div className="pf-next-intro"><span>THE PERFUMIA ATELIER <span aria-hidden="true">✧</span> YOUR PERSONAL SPACE</span><Link to="/settings">Personalize your account <ArrowUpRight/></Link></div>
      <div className="pf-next-hero">
        <div className="pf-next-hero-copy">
          <span className="pf-next-greeting"><span className="pf-next-greeting-dot"/> WELCOME BACK, {name.toLocaleUpperCase()}</span>
          <h1 id="pf-next-title">Thoughtful gifting,<br/><em>beautifully yours.</em></h1>
          <p>Find a fragrance they'll love, add a personal message, and let PERFUMIA take care of the details. Every memorable gift begins here.</p>
          <div className="pf-next-actions">
            <button className="pf-primary-action" type="button" onClick={onOpenFinder}>Create a new gift <ArrowUpRight/></button>
            <Link className="pf-light-action" to="/my-orders">Track my orders <ArrowRight/></Link>
          </div>
          <div className="pf-next-promise"><Heart/> A fragrance, a feeling, a moment to remember.</div>
        </div>
        <div className="pf-next-hero-art">
          <img src="/perfumia-gift-hero.webp" alt="PERFUMIA's signature pink personalized gift packaging with QR messages" />
          <div className="pf-next-art-label"><span className="pf-next-art-icon">✦</span><div><strong>THE GIFT OF A MEMORY</strong><small>Curated with care. Created for someone special.</small></div></div>
        </div>
      </div>
      <div className="pf-next-summary" aria-label="Live account overview">
        <Link to="/my-orders" className="pf-next-summary-item"><span className="pf-next-summary-icon"><Bag/></span><span><small>TOTAL ORDERS</small><strong>{loading || error ? '—' : orders.length}</strong></span><ArrowUpRight/></Link>
        <Link to="/my-orders" className="pf-next-summary-item"><span className="pf-next-summary-icon"><Box/></span><span><small>IN PROGRESS</small><strong>{loading || error ? '—' : active}</strong></span><ArrowUpRight/></Link>
        <Link to="/my-orders" className="pf-next-summary-item"><span className="pf-next-summary-icon"><Gift/></span><span><small>COMPLETED</small><strong>{loading || error ? '—' : completed}</strong></span><ArrowUpRight/></Link>
        <Link to="/notifications" className="pf-next-summary-item"><span className="pf-next-summary-icon"><Bell/></span><span><small>UNREAD UPDATES</small><strong>{unread === null ? '—' : unread}</strong></span><ArrowUpRight/></Link>
      </div>
      <div className="pf-next-section-title"><div><span className="pf-eyebrow">MADE SIMPLE, JUST FOR YOU</span><h2>Your gifting essentials</h2><p>Everything you need for a meaningful gesture, all in one place.</p></div></div>
      <div className="pf-next-quick-grid">
        <button type="button" onClick={onOpenFinder} className="pf-next-quick pf-next-quick-primary"><span className="pf-next-quick-icon"><Sparkles/></span><span className="pf-next-quick-overline">01 / DISCOVER</span><h3>Find the perfect scent</h3><p>Let our AI fragrance concierge guide your next beautiful gift.</p><span className="pf-next-quick-link">Start creating <ArrowUpRight/></span></button>
        <Link to="/my-orders" className="pf-next-quick"><span className="pf-next-quick-icon"><Bag/></span><span className="pf-next-quick-overline">02 / FOLLOW ALONG</span><h3>Your orders</h3><p>See the status of each gift and the details behind it.</p><span className="pf-next-quick-link">View my orders <ArrowRight/></span></Link>
        <Link to="/invoices" className="pf-next-quick"><span className="pf-next-quick-icon"><Qr/></span><span className="pf-next-quick-overline">03 / KEEP TRACK</span><h3>Invoices & receipts</h3><p>Browse your issued invoices and important purchase details.</p><span className="pf-next-quick-link">View invoices <ArrowRight/></span></Link>
        <Link to="/complaints" className="pf-next-quick"><span className="pf-next-quick-icon"><Message/></span><span className="pf-next-quick-overline">04 / HERE TO HELP</span><h3>Care & support</h3><p>{openTickets === null ? 'Need assistance? Reach our team directly.' : openTickets ? `${openTickets} support ${openTickets === 1 ? 'request' : 'requests'} still in progress.` : 'Questions or concerns? Our team is here.'}</p><span className="pf-next-quick-link">Contact support <ArrowRight/></span></Link>
      </div>
      <div className="pf-next-bottom-grid">
        <section className="pf-next-orders-panel" aria-labelledby="pf-next-orders-title"><div className="pf-next-panel-head"><div><span className="pf-eyebrow">YOUR RECENT ACTIVITY</span><h2 id="pf-next-orders-title">Recent orders</h2></div><Link to="/my-orders">View all <ArrowRight/></Link></div>
          {loading ? <p role="status" className="pf-next-panel-empty">Loading your orders…</p> : error ? <div className="pf-next-panel-empty" role="alert"><p>{error}</p><button type="button" onClick={() => setReload(n => n + 1)}>Try again <ArrowRight/></button></div> : !recent.length ? <div className="pf-next-panel-empty"><Gift/><h3>Your gifting story starts here.</h3><p>When you create your first gift, its progress will appear right here.</p><button type="button" onClick={onOpenFinder}>Create a gift <ArrowRight/></button></div> : <div className="pf-next-order-items">{recent.map(order => <Link to="/my-orders" key={order.id} className="pf-next-order-item"><span className="pf-next-order-emoji"><Gift/></span><span><strong>{order.perfume?.name || 'Personalized perfume gift'}</strong><small>{order.orderNumber || 'PERFUMIA order'} · {dateText(order.createdAt)}</small></span><span className={`pf-status pf-status-${order.status.toLowerCase()}`}>{order.status.replaceAll('_', ' ')}</span><ArrowRight/></Link>)}</div>}
        </section>
        <aside className="pf-next-concierge"><span className="pf-eyebrow">THE PERFUMIA PROMISE</span><div className="pf-next-concierge-symbol">✧</div><h2>A little more <em>meaning</em> in every gift.</h2><p>Your message, their favorite fragrance, and that first beautiful moment of opening. We make the details feel effortless.</p><Link to="/#collection">Explore the collection <ArrowUpRight/></Link></aside>
      </div>
    </div>
  </section>
}
