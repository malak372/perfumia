import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getUserInvoice, listUserInvoices, type CustomerInvoice } from '../../shared/api'
import { ArrowRight, ArrowUpRight, Bag, Qr } from '../../shared/Icons'
import { AccountShell } from '../components/AccountShell'

const dateText = (value?: string | null) => { if (!value) return '—'; const d = new Date(value); return Number.isFinite(d.getTime()) ? d.toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' }) : '—' }
const currencyText = (value: number | string | null | undefined, currency?: string | null) => {
  const number = Number(value)
  if (value == null || !Number.isFinite(number)) return '—'
  const code = currency?.toUpperCase() || 'USD'
  try { return new Intl.NumberFormat(undefined, { style:'currency', currency: code }).format(number) }
  catch { return `${number.toFixed(2)} ${code}` }
}

export function UserInvoicesPage() {
  const [invoices, setInvoices] = useState<CustomerInvoice[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [detail, setDetail] = useState<CustomerInvoice | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  useEffect(() => {
    let live = true
    setLoading(true); setError('')
    listUserInvoices().then(data => { if (live) setInvoices(data) }).catch(cause => { if (live) setError(cause instanceof Error ? cause.message : 'Unable to load invoices.') }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [refresh])
  useEffect(() => {
    if (!selected) {setDetail(null);setDetailError('');return}
    let live = true
    setDetailLoading(true);setDetailError('')
    getUserInvoice(selected).then(data => {if(live)setDetail(data)}).catch(cause=> {if(live)setDetailError(cause instanceof Error ? cause.message : 'Unable to load invoice details.')}).finally(()=> {if(live)setDetailLoading(false)})
    return () => {live = false}
  }, [selected])
  return <AccountShell><div className="pf-account-width pf-account-page">
    <div className="pf-page-top"><div><span className="pf-eyebrow">YOUR PURCHASE RECORDS</span><h1>My <em>invoices.</em></h1><p>Details of your perfume gift purchases, elegantly kept in one place.</p></div><Link className="pf-light-action" to="/my-orders">My orders <ArrowUpRight/></Link></div>
    <div className="pf-support-note"><span><Qr/></span><div><strong>Every little detail, easy to find.</strong><p>Only invoices returned by your PERFUMIA account are shown here. Your invoice records remain private to your account.</p></div></div>
    <section className="pf-surface" aria-labelledby="pf-invoices-title"><div className="pf-section-top"><div><span className="pf-eyebrow">THOUGHTFULLY ORGANIZED</span><h2 id="pf-invoices-title">Invoice history</h2></div><button className="pf-inline-action" type="button" onClick={() => setRefresh(n => n + 1)}>Refresh <ArrowRight/></button></div>
      {loading ? <p className="pf-data-state" role="status">Loading your invoices…</p> : error ? <div className="pf-data-state" role="alert"><p>{error}</p><button type="button" onClick={() => setRefresh(n => n + 1)}>Try again <ArrowRight/></button></div> : !invoices.length ? <div className="pf-data-state"><Qr/><h3>No invoices yet.</h3><p>Once invoices are issued for your purchases, you can find their details here.</p><Link className="pf-primary-action" to="/my-orders">Go to my orders <ArrowUpRight/></Link></div> : <div className="pf-invoice-list">{[...invoices].sort((a,b)=>Date.parse(b.issuedAt || b.createdAt || '') - Date.parse(a.issuedAt || a.createdAt || '')).map(invoice => <article className="pf-invoice-row" key={invoice.id}><span className="pf-invoice-icon"><Qr/></span><div><span className="pf-overline">ISSUED {dateText(invoice.issuedAt || invoice.createdAt)}</span><h3>{invoice.invoiceNumber || `Invoice ${invoice.id.slice(0,8)}`}</h3><p>{invoice.order?.orderNumber || invoice.orderNumber || 'PERFUMIA purchase'}</p></div><strong>{currencyText(invoice.total ?? invoice.amount ?? invoice.order?.unitPrice, invoice.currency)}</strong><span className={`pf-status pf-status-${(invoice.status || '').toLowerCase()}`}>{(invoice.status || 'ISSUED').replaceAll('_',' ')}</span><button className="pf-inline-action" type="button" aria-expanded={selected===invoice.id} onClick={()=>setSelected(selected===invoice.id?null:invoice.id)}>{selected===invoice.id?'Close':'Details'} <ArrowRight/></button>
        {selected===invoice.id && <div className="pf-invoice-detail">{detailLoading ? <p>Loading invoice details…</p> : detailError ? <p role="alert">{detailError}</p> : detail ? <><div><small>INVOICE</small><strong>{detail.invoiceNumber || detail.id}</strong></div><div><small>ORDER</small><strong>{detail.order?.orderNumber || detail.orderNumber || detail.orderId || '—'}</strong></div><div><small>ISSUED</small><strong>{dateText(detail.issuedAt || detail.createdAt)}</strong></div><div><small>AMOUNT</small><strong>{currencyText(detail.total ?? detail.amount ?? detail.order?.unitPrice, detail.currency)}</strong></div><div><small>STATUS</small><strong>{detail.status?.replaceAll('_',' ') || '—'}</strong></div></> : null}</div>}
      </article>)}</div>}
    </section>
    <div className="pf-bottom-hint"><span><Bag/></span><p>Looking for a specific gift? <Link to="/my-orders">Visit My Orders.</Link></p></div>
  </div></AccountShell>
}
