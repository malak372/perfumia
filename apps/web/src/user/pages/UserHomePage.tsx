import { useEffect, useMemo, useState } from 'react'
import { listPerfumes } from '../../shared/api'
import type { Perfume } from '../../shared/types'
import { Header } from '../components/Header'
import { Hero } from '../components/Hero'
import { ValueStrip } from '../components/ValueStrip'
import { Collection } from '../components/Collection'
import { AiPreview } from '../components/AiPreview'
import { HowItWorks } from '../components/HowItWorks'
import { Personalization } from '../components/Personalization'
import { AutomationStory } from '../components/AutomationStory'
import { TrackOrder } from '../components/TrackOrder'
import { Philosophy } from '../components/Philosophy'
import { Footer } from '../components/Footer'
import { PerfumeModal } from '../components/PerfumeModal'
import { GiftFinder } from '../components/GiftFinder'

export function UserHomePage(){
  const[finderOpen,setFinderOpen]=useState(false);const[perfumes,setPerfumes]=useState<Perfume[]>([]);const[loading,setLoading]=useState(true);const[error,setError]=useState('');const[selectedPerfume,setSelectedPerfume]=useState<Perfume|null>(null)
  useEffect(()=>{let mounted=true;listPerfumes().then(data=>{if(mounted)setPerfumes(Array.isArray(data)?data:[])}).catch(e=>{if(mounted)setError(e instanceof Error?e.message:'Could not load perfumes.')}).finally(()=>{if(mounted)setLoading(false)});return()=>{mounted=false}},[])
  const heroPerfume=useMemo(()=>perfumes.find(p=>p.imageUrl)||perfumes[0]||null,[perfumes])
  const openFinder=()=>setFinderOpen(true)
  return <div className="user-app"><Header onOpenFinder={openFinder}/><main><Hero heroPerfume={heroPerfume} loading={loading} onOpenFinder={openFinder} onViewPerfume={setSelectedPerfume}/><ValueStrip/><Collection perfumes={perfumes} loading={loading} error={error} onViewPerfume={setSelectedPerfume}/><AiPreview perfumes={perfumes} onOpenFinder={openFinder}/><HowItWorks/><Personalization onOpenFinder={openFinder}/><AutomationStory/><TrackOrder/><Philosophy onOpenFinder={openFinder}/></main><Footer onOpenFinder={openFinder}/><PerfumeModal perfume={selectedPerfume} onClose={()=>setSelectedPerfume(null)} onOpenFinder={openFinder}/><GiftFinder open={finderOpen} onClose={()=>setFinderOpen(false)} perfumes={perfumes}/></div>
}
