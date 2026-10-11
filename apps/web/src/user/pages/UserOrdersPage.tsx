import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { cancelUserOrder, listUserOrders } from '../../shared/api'
import type { TrackingOrder } from '../../shared/types'
import { ArrowRight, ArrowUpRight, Bag, Box, Gift, Message, Search } from '../../shared/Icons'
import { PerfumeMedia } from '../../shared/PerfumeMedia'
import { AccountShell } from '../components/AccountShell'

type Filter = 'ALL' | 'ACTIVE' | 'COMPLETED' | 'OTHER'
const cleanStatus = (status: string) => (status || 'UNKNOWN').replaceAll('_', ' ')
const dateText = (value: string) => {
  const d = new Date(value)
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—'
}
const completed = (s: string) => s.toUpperCase() === 'COMPLETED'
const other = (s: string) => ['FAILED','CANCELLED'].includes(s.toUpperCase())

export function UserOrdersPage() {
  const [orders, setOrders] = useState<TrackingOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('ALL')
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const [cancelBusy, setCancelBusy] = useState<string | null>(null)
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null)
  const [cancelError, setCancelError] = useState('')

  useEffect(() => {
    let live = true
    setLoading(true); setError('')
    listUserOrders().then(data => { if (live) setOrders(Array.isArray(data) ? data : []) })
      .catch(reason => { if (live) setError(reason instanceof Error ? reason.message : 'Could not load your orders.') })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [reload])
  async function handleCancel(order: TrackingOrder) {
    if (cancelBusy) return
    setCancelBusy(order.id); setCancelError('')
    try { await cancelUserOrder(order.id); setExpanded(null); setConfirmCancel(null); setReload(n => n + 1) }
    catch (reason) { setCancelError(reason instanceof Error ? reason.message : 'Unable to cancel order.') }
    finally { setCancelBusy(null) }
  }
  const filtered = useMemo(() => orders.filter(order => {
    const matches = [order.orderNumber, order.perfume?.name, order.recipientName].some(value => (value || '').toLowerCase().includes(query.toLowerCase().trim()))
    return matches && (filter === 'ALL' || filter === 'COMPLETED' && completed(order.status) || filter === 'OTHER' && other(order.status) || filter === 'ACTIVE' && !completed(order.status) && !other(order.status))
  }).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)), [orders, filter, query])

  return <AccountShell>
    <div className="pf-account-width pf-account-page">
      <div className="pf-page-top"><div><span className="pf-eyebrow">YOUR PERFUMIA JOURNEY</span><h1>My <em>orders.</em></h1><p>A lovely place to revisit every gift, track its progress, and find its details.</p></div><Link className="pf-primary-action" to="/?new-order=1">New gift <ArrowUpRight/></Link></div>
      <div className="pf-mini-stats"><div><span><Bag/></span><small>ALL ORDERS</small><strong>{loading || error ? '—' : orders.length}</strong></div><div><span><Box/></span><small>IN PROGRESS</small><strong>{loading || error ? '—' : orders.filter(o => !completed(o.status) && !other(o.status)).length}</strong></div><div><span><Gift/></span><small>COMPLETED</small><strong>{loading || error ? '—' : orders.filter(o => completed(o.status)).length}</strong></div></div>
      {cancelError && <div className="pf-feedback pf-feedback-error" role="alert">{cancelError}<button type="button" onClick={() => setCancelError('')}>Dismiss</button></div>}
      <section className="pf-surface pf-orders-surface" aria-labelledby="pf-orders-title"><div className="pf-section-top"><div><span className="pf-eyebrow">EVERY MOMENT, TOGETHER</span><h2 id="pf-orders-title">Order history</h2></div><button type="button" className="pf-inline-action" onClick={() => setReload(n => n + 1)}>Refresh <ArrowRight/></button></div>
        <div className="pf-toolbar"><div className="pf-tabs" role="group" aria-label="Filter orders">{([['ALL','All orders'],['ACTIVE','In progress'],['COMPLETED','Completed'],['OTHER','Other']] as const).map(([key,label]) => <button key={key} type="button" aria-pressed={filter === key} className={filter === key ? 'is-active' : ''} onClick={() => setFilter(key)}>{label}</button>)}</div><label className="pf-search-input"><Search/><span className="pf-visually-hidden">Search orders</span><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search order or perfume" /></label></div>
        {loading ? <p className="pf-data-state" role="status">Gathering your beautiful moments…</p>
        : error ? <div className="pf-data-state" role="alert"><p>{error}</p><button type="button" onClick={() => setReload(n => n + 1)}>Try again <ArrowRight/></button></div>
        : !orders.length ? <div className="pf-data-state"><Gift/><h3>Your first gift is waiting.</h3><p>No orders yet. Start with our AI fragrance concierge and create something unforgettable.</p><Link className="pf-primary-action" to="/?new-order=1">Create my first gift <ArrowUpRight/></Link></div>
        : !filtered.length ? <div className="pf-data-state"><Search/><h3>No matching orders</h3><p>Try another search or choose a different status.</p><button type="button" onClick={() => {setQuery('');setFilter('ALL')}}>Clear filters</button></div>
        : <div className="pf-order-list">{filtered.map(order => <article key={order.id} className="pf-order-card"><div className="pf-order-main"><div className="pf-order-photo"><PerfumeMedia imageUrl={order.perfume?.imageUrl} name={order.perfume?.name || 'PERFUMIA fragrance'}/></div><div className="pf-order-name"><span className="pf-overline">{order.orderNumber || 'PERFUMIA ORDER'} · {dateText(order.createdAt)}</span><h3>{order.perfume?.name || 'Personalized perfume gift'}</h3><p>{order.recipientName ? `Prepared for ${order.recipientName}` : 'A thoughtful PERFUMIA gift'}</p></div><div className="pf-order-side"><span className={`pf-status pf-status-${order.status.toLowerCase()}`}>{cleanStatus(order.status)}</span><strong>{Number.isFinite(Number(order.unitPrice)) ? `$${Number(order.unitPrice).toFixed(2)}` : '—'}</strong><button className="pf-inline-action" type="button" aria-expanded={expanded === order.id} onClick={() => setExpanded(expanded === order.id ? null : order.id)}>{expanded === order.id ? 'Hide details' : 'View details'} <ArrowRight/></button></div></div>
          {expanded === order.id && <div className="pf-order-details"><div><small>ORDER NUMBER</small><strong>{order.orderNumber || '—'}</strong></div><div><small>ORDER STATUS</small><strong>{cleanStatus(order.status)}</strong></div><div><small>LAST UPDATED</small><strong>{dateText(order.updatedAt)}</strong></div><div><small>PREPARATION</small><strong>{order.hardware?.status?.replaceAll('_',' ') || 'Not available yet'}</strong></div><div><small>PERSONAL MESSAGE</small><strong>{order.giftMessage?.type && order.giftMessage.type !== 'NONE' ? `${order.giftMessage.type.toLowerCase()} message` : 'No message added'}</strong></div><div className="pf-order-cta">{['CREATED', 'PENDING_PAYMENT'].includes(order.status.toUpperCase()) && (confirmCancel === order.id ? <div className="pf-cancel-confirm"><span>Cancel this order? This cannot be undone.</span><button type="button" disabled={cancelBusy !== null} className="pf-cancel-action" onClick={() => handleCancel(order)}>{cancelBusy === order.id ? 'Cancelling…' : 'Yes, cancel'}</button><button type="button" disabled={cancelBusy !== null} className="pf-keep-action" onClick={() => setConfirmCancel(null)}>Keep order</button></div> : <button type="button" className="pf-cancel-action" onClick={() => setConfirmCancel(order.id)}>Cancel order</button>)}<Link to="/invoices">Invoices <ArrowUpRight/></Link><Link to="/complaints" state={{ orderId: order.id }}>Need help? <Message/></Link></div></div>}
        </article>)}</div>}
      </section>
      <div className="pf-bottom-hint"><span>✧</span><p>Your order details are retrieved securely from your PERFUMIA account. Need help? <Link to="/complaints">Contact support.</Link></p></div>
    </div>
  </AccountShell>
}
