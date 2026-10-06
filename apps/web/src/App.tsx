import { useEffect, useState } from 'react'
import './App.css'
import { Collection } from './components/Collection'
import { Experience } from './components/Experience'
import { Footer } from './components/Footer'
import { GiftFinder } from './components/GiftFinder'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { Story } from './components/Story'
import { listPerfumes } from './lib/api'
import type { Perfume } from './types/perfumia'

function App() {
  const [finderOpen, setFinderOpen] = useState(false)
  const [perfumes, setPerfumes] = useState<Perfume[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    listPerfumes()
      .then((data) => { if (mounted) setPerfumes(Array.isArray(data) ? data : []) })
      .catch(() => { /* Home remains beautiful with design fallbacks while API is offline. */ })
      .finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [])

  const heroPerfume = perfumes[0] || null
  const openFinder = () => setFinderOpen(true)

  return (
    <div className="app-shell">
      <Header onOpenFinder={openFinder} />
      <main>
        <Hero heroPerfume={heroPerfume} onOpenFinder={openFinder} />
        <Collection perfumes={perfumes} loading={loading} onOpenFinder={openFinder} />
        <Experience onOpenFinder={openFinder} />
        <Story />
      </main>
      <Footer onOpenFinder={openFinder} />
      <GiftFinder open={finderOpen} onClose={() => setFinderOpen(false)} />
    </div>
  )
}

export default App
