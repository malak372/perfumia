import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { listUserOrders, signOutAccount } from '../../shared/api'
import { readSession } from '../../shared/auth'
import type { TrackingOrder } from '../../shared/types'
import { ArrowUpRight, Bag, LogOut } from '../../shared/Icons'
import { PerfumeMedia } from '../../shared/PerfumeMedia'

export function UserOrdersPage() {
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const session = readSession()

  async function handleSignOut() {
    if (signingOut) return
    setSigningOut(true)
    try {
      const revoked = await signOutAccount()
      navigate('/', { replace: true })
      if (!revoked) window.alert('Signed out on this device; the server could not confirm session revocation.')
    } finally {
      setSigningOut(false)
    }
  }
  const [orders, setOrders] = useState<TrackingOrder[]>([])
  const [loading, setLoading] = useState(Boolean(session?.user.role === 'USER'))
  const [error, setError] = useState('')
  useEffect(() => {
    if (session?.user.role !== 'USER') return
    let active = true
    listUserOrders().then(data => {if(active)setOrders(Array.isArray(data)?data:[])})
      .catch(e => {if(active)setError(e instanceof Error?e.message:'Unable to load orders.')})
      .finally(() => {if(active)setLoading(false)})
    return () => {active = false}
  }, [session?.user.role])
  return <div className="account-page">
    <header className="simple-page-nav">
      <Link className="simple-wordmark" to="/">✧ PERFUMIA</Link>
      <div className="account-nav-actions">
        <Link to="/">Back to dashboard <ArrowUpRight/></Link>
        {session?.user.role === 'USER' && <button className="account-sign-out" type="button" onClick={handleSignOut} disabled={signingOut}>
          <LogOut/> {signingOut ? 'Signing out…' : 'Sign Out'}
        </button>}
      </div>
    </header>
    <main className="account-content"><span className="section-kicker">THE PERFUMIA EXPERIENCE</span><h1>My <em>orders.</em></h1><p className="page-intro">Every thoughtful gift, together in one place.</p>
      {session?.user.role !== 'USER' ? <div className="account-empty"><Bag/><h2>Sign in to view your gifts.</h2><p>Guest orders can still be tracked using the secure token from your order confirmation.</p><Link className="button button-primary" to="/login">Sign in <ArrowUpRight/></Link><Link className="text-link" to="/#track">Track a guest order</Link></div>
      : loading ? <div className="account-empty"><p>Loading your orders…</p></div>
      : error ? <div className="account-empty" role="alert"><h2>Could not load orders.</h2><p>{error}</p></div>
      : orders.length === 0 ? <div className="account-empty"><Bag/><h2>Your story starts here.</h2><p>When you place an order, it will appear here.</p><Link className="button button-primary" to="/">Discover fragrances <ArrowUpRight/></Link></div>
      : <div className="order-history-list">{orders.map(order => <article className="order-history-item" key={order.id}>
          <div className="order-history-image"><PerfumeMedia imageUrl={order.perfume?.imageUrl} name={order.perfume?.name||'PERFUMIA gift'}/></div>
          <div><span className="perfume-brand">{order.orderNumber}</span><h2>{order.perfume?.name||'Personalized perfume gift'}</h2><p>{order.recipientName?`For ${order.recipientName} · `:''}{new Date(order.createdAt).toLocaleDateString()}</p><span className="order-status">{order.status.replaceAll('_',' ')}</span></div>
          <strong>${Number(order.unitPrice).toFixed(2)}</strong>
        </article>)}</div>}
    </main>
  </div>
}
