import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { createSupportTicket, getSupportTicket, listSupportTickets, listUserOrders, type SupportTicket } from '../../shared/api'
import type { TrackingOrder } from '../../shared/types'
import { ArrowRight, ArrowUpRight, Check, Message, Plus } from '../../shared/Icons'
import { AccountShell } from '../components/AccountShell'

const statuses: Record<string, string> = { OPEN: 'Open', IN_PROGRESS: 'In progress', RESOLVED: 'Resolved', CLOSED: 'Closed' }
function ticketDate(value?: string) { if (!value) return '—'; const d = new Date(value); return Number.isFinite(d.getTime()) ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—' }

export function UserComplaintsPage() {
  const location = useLocation()
  const linkedOrder = (location.state as { orderId?: string } | null)?.orderId || ''
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [orders, setOrders] = useState<TrackingOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [newOpen, setNewOpen] = useState(Boolean(linkedOrder))
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState('OTHER')
  const [orderId, setOrderId] = useState(linkedOrder)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [success, setSuccess] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [detail, setDetail] = useState<SupportTicket | null>(null)
  const [detailError, setDetailError] = useState('')
  const [detailLoading, setDetailLoading] = useState(false)
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let live = true
    setLoading(true); setListError('')
    Promise.allSettled([listSupportTickets(), listUserOrders()]).then(([t, o]) => {
      if (!live) return
      if (t.status === 'fulfilled') setTickets(t.value)
      else setListError(t.reason instanceof Error ? t.reason.message : 'Unable to load tickets.')
      if (o.status === 'fulfilled') setOrders(o.value)
    }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [refresh])
  useEffect(() => {
    if (!selected) { setDetail(null); setDetailError(''); return }
    let live = true
    setDetailLoading(true); setDetailError('')
    getSupportTicket(selected).then(result => { if (live) setDetail(result) }).catch(cause => { if (live) setDetailError(cause instanceof Error ? cause.message : 'Could not open this ticket.') }).finally(() => { if (live) setDetailLoading(false) })
    return () => { live = false }
  }, [selected])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true); setSubmitError(''); setSuccess('')
    try {
      const payload = { subject: subject.trim(), category, message: message.trim(), ...(orderId ? { orderId } : {}) }
      const result = await createSupportTicket(payload)
      setSuccess(result.ticketNumber ? `Ticket ${result.ticketNumber} was submitted successfully.` : 'Your support ticket was submitted successfully.')
      setSubject(''); setCategory('OTHER'); setOrderId(''); setMessage(''); setNewOpen(false)
      setRefresh(n => n + 1)
    } catch (cause) { setSubmitError(cause instanceof Error ? cause.message : 'Could not send your request.') }
    finally { setBusy(false) }
  }

  return <AccountShell><div className="pf-account-width pf-account-page">
    <div className="pf-page-top"><div><span className="pf-eyebrow">WE'RE HERE FOR EVERY DETAIL</span><h1>Support & <em>complaints.</em></h1><p>Share a concern, follow the status of your requests, and find replies from our team.</p></div><button className="pf-primary-action" type="button" onClick={() => { setNewOpen(s => !s); setSuccess('') }}>{newOpen ? 'Close form' : 'New complaint'} <Plus/></button></div>
    <div className="pf-support-note"><span><Message/></span><div><strong>A personal touch, even when something goes wrong.</strong><p>Tell us what's happened. Your message will be saved as a support ticket for the PERFUMIA team.</p></div></div>
    {success && <div className="pf-feedback pf-feedback-success" role="status"><Check/>{success}</div>}
    {newOpen && <section className="pf-surface pf-form-surface" aria-labelledby="pf-new-ticket"><div className="pf-section-top"><div><span className="pf-eyebrow">LET'S MAKE IT RIGHT</span><h2 id="pf-new-ticket">Create a support ticket</h2></div></div>
      <form onSubmit={submit} className="pf-portal-form"><div className="pf-form-grid"><label><span>What is this about?</span><select value={category} onChange={e => setCategory(e.target.value)} required><option value="OTHER">General support</option><option value="ORDER">My order</option><option value="PAYMENT">Payment or invoice</option><option value="DELIVERY">Delivery</option><option value="HARDWARE">Gift preparation</option><option value="ACCOUNT">Account</option></select></label><label><span>Related order (optional)</span><select value={orderId} onChange={e => setOrderId(e.target.value)}><option value="">Not related to a specific order</option>{orders.map(order => <option key={order.id} value={order.id}>{order.orderNumber || order.id} · {order.perfume?.name || 'Gift'}</option>)}</select></label></div><label><span>Subject</span><input type="text" value={subject} onChange={e => setSubject(e.target.value)} placeholder="A short summary of your concern" maxLength={150} minLength={3} required/></label><label><span>Tell us what happened</span><textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="Describe your concern and what would help us resolve it…" rows={6} minLength={5} maxLength={3000} required/></label>{submitError && <div className="pf-feedback pf-feedback-error" role="alert">{submitError}</div>}<div className="pf-form-actions"><span>Submitted securely to our support team.</span><button type="submit" className="pf-primary-action" disabled={busy}>{busy ? 'Submitting…' : 'Submit complaint'} <ArrowUpRight/></button></div></form>
    </section>}
    <section className="pf-surface pf-tickets-surface" aria-labelledby="pf-tickets-title"><div className="pf-section-top"><div><span className="pf-eyebrow">YOUR CONVERSATIONS</span><h2 id="pf-tickets-title">My support tickets</h2></div><button type="button" className="pf-inline-action" onClick={() => setRefresh(n => n + 1)}>Refresh <ArrowRight/></button></div>
      {loading ? <p className="pf-data-state" role="status">Loading your support requests…</p> : listError ? <div className="pf-data-state" role="alert"><p>{listError}</p><button type="button" onClick={() => setRefresh(n => n + 1)}>Try again</button></div> : !tickets.length ? <div className="pf-data-state"><Message/><h3>No complaints so far.</h3><p>Everything looking good? Wonderful. If you need assistance, your first ticket will appear right here.</p><button type="button" onClick={() => setNewOpen(true)}>Start a request <ArrowRight/></button></div> : <div className="pf-tickets-list">{[...tickets].sort((a,b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).map(ticket => <article key={ticket.id} className="pf-ticket"><div><span className="pf-overline">{ticket.ticketNumber || 'SUPPORT REQUEST'} · {ticketDate(ticket.createdAt)}</span><h3>{ticket.subject}</h3><p>{ticket.category?.replaceAll('_',' ') || 'General support'}</p></div><span className={`pf-status pf-status-${ticket.status.toLowerCase()}`}>{statuses[ticket.status] || ticket.status.replaceAll('_',' ')}</span><button type="button" className="pf-inline-action" aria-expanded={selected === ticket.id} onClick={() => setSelected(selected === ticket.id ? null : ticket.id)}>{selected === ticket.id ? 'Close' : 'View reply'} <ArrowRight/></button>
      {selected === ticket.id && <div className="pf-ticket-detail">{detailLoading ? <p>Loading conversation…</p> : detailError ? <p role="alert">{detailError}</p> : detail ? <><div><span>YOUR MESSAGE</span><p>{detail.message}</p></div><div className="pf-ticket-reply"><span>TEAM RESPONSE</span><p>{detail.adminReply || detail.reply || 'Our team has not replied yet. Check back here for updates.'}</p></div></> : null}</div>}</article>)}</div>}
    </section>
    <div className="pf-bottom-hint"><span>✧</span><p>Have a general question instead? <Link to="/#contact">Send a message via Contact Us.</Link></p></div>
  </div></AccountShell>
}
