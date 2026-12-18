import { useEffect, useState } from 'react'
import { Network } from 'lucide-react'

import { useGateway } from '@/api'
import { find_planned_feature, type Feature } from '@/features'
import { FeaturePage } from '@/pages/FeaturePage'
import { FuelPage } from '@/pages/FuelPage'
import { HomePage } from '@/pages/HomePage'

// Pages: "#/" (home), "#/fuel" and "#/feature/<slug>" (one per planned feature).
// The part after # changes without reloading, and the phone's back button still works.
type Page = { name: 'home' } | { name: 'fuel' } | { name: 'feature'; feature: Feature }

const FEATURE_PREFIX = '#/feature/'

function read_page(): Page {
  const hash = window.location.hash
  if (hash === '#/fuel') return { name: 'fuel' }
  if (hash.startsWith(FEATURE_PREFIX)) {
    const feature = find_planned_feature(hash.slice(FEATURE_PREFIX.length))
    if (feature) return { name: 'feature', feature }
  }
  return { name: 'home' } // also for an unknown address
}

function Header() {
  return (
    <header className="sticky top-0 z-10 border-b-2 border-border bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6">
        <div className="flex items-center gap-3">
          {/* Only the icon looks clickable, on purpose: it does nothing */}
          <button
            type="button"
            aria-label="CAN Gateway"
            className="grid size-10 cursor-pointer place-items-center rounded-base border-2 border-border bg-main shadow-[2px_2px_0_0_#000] transition-all duration-150 outline-none hover:-translate-x-px hover:-translate-y-px hover:shadow-[4px_4px_0_0_#000] focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            <Network className="size-5" />
          </button>
          <span className="leading-tight">
            <span className="block font-heading text-base font-extrabold tracking-tight uppercase">CAN Gateway</span>
            <span className="block text-xs font-semibold text-neutral-600">Remote ECU configuration</span>
          </span>
        </div>
      </div>
    </header>
  )
}

export default function App() {
  const [page, set_page] = useState(read_page())
  const gateway = useGateway()

  useEffect(() => {
    function on_hash_change() {
      set_page(read_page())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on_hash_change)
    return () => window.removeEventListener('hashchange', on_hash_change)
  }, [])

  return (
    <div className="grid-background min-h-dvh">
      <Header />
      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        {page.name === 'fuel' && <FuelPage gateway={gateway} />}
        {page.name === 'feature' && <FeaturePage key={page.feature.slug} feature={page.feature} />}
        {page.name === 'home' && <HomePage />}
      </main>
    </div>
  )
}
