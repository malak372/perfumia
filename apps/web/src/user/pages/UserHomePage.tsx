import { useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { listPerfumes } from '../../shared/api'
import { readSession } from '../../shared/auth'
import type { Perfume } from '../../shared/types'
import { Header } from '../components/Header'
import { Hero } from '../components/Hero'
import { ValueStrip } from '../components/ValueStrip'
import { HowItWorks } from '../components/HowItWorks'
import { Collection } from '../components/Collection'
import { AiPreview } from '../components/AiPreview'
import { GiftPackaging } from '../components/GiftPackaging'
import { Philosophy } from '../components/Philosophy'
import { Personalization } from '../components/Personalization'
import { AutomationStory } from '../components/AutomationStory'
import { TrackOrder } from '../components/TrackOrder'
import { Footer } from '../components/Footer'
import { ContactSection } from '../components/ContactSection'
import { PerfumeModal } from '../components/PerfumeModal'
import { GiftFinder } from '../components/GiftFinder'
import { CustomerDashboard } from '../components/CustomerDashboard'

export function UserHomePage() {
  const { hash } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [isCustomer, setIsCustomer] = useState(() => readSession()?.user.role === 'USER')
  const [finderOpen, setFinderOpen] = useState(false)
  const [perfumes, setPerfumes] = useState<Perfume[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedPerfume, setSelectedPerfume] = useState<Perfume | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    const sync = () => setIsCustomer(readSession()?.user.role === 'USER')
    window.addEventListener('perfumia-auth-changed', sync)
    window.addEventListener('storage', sync)
    return () => { window.removeEventListener('perfumia-auth-changed', sync); window.removeEventListener('storage', sync) }
  }, [])

  useEffect(() => {
    let mounted = true
    setLoading(true)
    setError('')
    listPerfumes()
      .then(data => { if (mounted) setPerfumes(Array.isArray(data) ? data : []) })
      .catch(e => { if (mounted) { setPerfumes([]); setError(e instanceof Error ? e.message : 'Could not load perfumes.') } })
      .finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [refreshKey])

  useEffect(() => {
    if (!hash) return
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }))
    return () => cancelAnimationFrame(frame)
  }, [hash])

  useEffect(() => {
    if (searchParams.get('new-order') !== '1') return
    setFinderOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('new-order')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const openFinder = () => setFinderOpen(true)
  return <div className={`user-app ${isCustomer ? 'pf-customer-portal pf-customer-home' : ''}`}>
    <Header onOpenFinder={openFinder}/>
    <main>
      {isCustomer ? <CustomerDashboard onOpenFinder={openFinder}/> : <Hero onOpenFinder={openFinder}/>}
      {!isCustomer && <ValueStrip/>}
      {!isCustomer && <HowItWorks/>}
      <Collection perfumes={perfumes} loading={loading} error={error} onRetry={() => setRefreshKey(n => n + 1)} onViewPerfume={setSelectedPerfume}/>
      {!isCustomer && <AiPreview perfumes={perfumes} onOpenFinder={openFinder}/>}
      {!isCustomer && <GiftPackaging/>}
      {!isCustomer && <><Philosophy onOpenFinder={openFinder}/><Personalization onOpenFinder={openFinder}/><AutomationStory/><TrackOrder/></>}
      <ContactSection/>
    </main>
    <Footer onOpenFinder={openFinder} isCustomer={isCustomer}/>
    <PerfumeModal perfume={selectedPerfume} onClose={() => setSelectedPerfume(null)} onOpenFinder={openFinder}/>
    <GiftFinder open={finderOpen} onClose={() => setFinderOpen(false)} perfumes={perfumes}/>
  </div>
}
