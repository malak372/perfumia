import { useEffect, useState } from 'react'
import { trackOrder } from '../../shared/api'
import type { TrackingOrder } from '../../shared/types'
import { ArrowRight, Lock } from '../../shared/Icons'

function normalize(value: string) {
  const input = value.trim()
  if (!input) return ''
  try {
    const u = new URL(input)
    const fromQuery = u.searchParams.get('trackingToken')
    if (fromQuery) return fromQuery
    const parts = u.pathname.split('/track/')
    if (parts.length > 1) return decodeURIComponent(parts[parts.length - 1]).replace(/\/$/, '')
  } catch { /* A tracking token isn't necessarily a URL. */ }
  const i = input.lastIndexOf('/track/')
  return i < 0 ? input : input.slice(i + '/track/'.length).split(/[?#]/)[0]
}

export function TrackOrder() {
  const initial = new URLSearchParams(window.location.search).get('trackingToken') || ''
  const [token, setToken] = useState(initial)
  const [order, setOrder] = useState<TrackingOrder | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function fetchStatus(raw: string) {
    const t = normalize(raw)
    if (!t) {setError('Enter the tracking token or link from your confirmation.');return}
    setLoading(true);setError('');setOrder(null)
    try {setOrder(await trackOrder(t))}
    catch (e) {setError(e instanceof Error?e.message:'Could not find that order.')}
    finally {setLoading(false)}
  }
  useEffect(() => {
    if (!initial) return
    let active = true
    trackOrder(initial).then(data => {if(active)setOrder(data)})
      .catch(e => {if(active)setError(e instanceof Error?e.message:'Could not find that order.')})
    return () => {active = false}
  }, [initial])
  return <section className="track-section" id="track">
    <div className="track-copy"><span className="section-kicker">05 / EVERY MOMENT MATTERS</span><h2>Track your gift.</h2><p>Stay close to every step. Enter the private tracking token from your order confirmation — no account required.</p><span className="guest-tracking"><Lock/> Guest orders welcome.</span></div>
    <div className="track-panel"><form onSubmit={e=>{e.preventDefault();void fetchStatus(token)}}>
      <label><span>Tracking token or secure link</span><input value={token} onChange={e=>setToken(e.target.value)} placeholder="Paste your tracking details" aria-label="Order tracking token"/></label>
      <button className="button button-primary" disabled={loading}>{loading?'Checking…':'Check status'} <ArrowRight/></button>
    </form><small>Order status is updated using your PERFUMIA server.</small>
    {error&&<div className="track-error" role="alert">{error}</div>}
    {order&&<div className="tracking-result"><div><span>Order</span><strong>{order.orderNumber}</strong></div><div><span>Status</span><strong>{order.status.replaceAll('_',' ')}</strong></div>{order.recipientName&&<div><span>For</span><strong>{order.recipientName}</strong></div>}{order.perfume?.name&&<div><span>Fragrance</span><strong>{order.perfume.name}</strong></div>}{order.hardware?.status&&<div><span>Preparation</span><strong>{order.hardware.status.replaceAll('_',' ')}</strong></div>}</div>}
    </div>
  </section>
}
