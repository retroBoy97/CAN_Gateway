import { ArrowRight } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { FUEL_FEATURE, PLANNED_FEATURES, type Feature } from '@/features'

// The only implemented feature: clicking it opens the fuel page
function FuelTile() {
  const Icon = FUEL_FEATURE.icon
  return (
    <a
      href="#/fuel"
      className="group flex aspect-square flex-col justify-between rounded-base border-2 border-border bg-main p-3 shadow-shadow transition-all hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none active:translate-x-boxShadowX active:translate-y-boxShadowY active:shadow-none sm:p-5"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-base border-2 border-border bg-white sm:size-12">
        <Icon className="size-4.5 sm:size-6" />
      </span>
      <span>
        <span className="block font-heading text-sm leading-tight font-extrabold sm:text-lg">{FUEL_FEATURE.title}</span>
        <span className="mt-1 line-clamp-2 text-[11px] leading-snug font-semibold text-black/75 sm:line-clamp-3 sm:text-sm">
          {FUEL_FEATURE.description}
        </span>
      </span>
      <span className="flex items-center justify-between rounded-base border-2 border-border bg-black px-2 py-1 text-[11px] font-bold text-white sm:px-3 sm:py-2 sm:text-sm">
        Open
        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1 sm:size-4" />
      </span>
    </a>
  )
}

// A feature planned for the internship: opens its own page
function PlannedTile({ feature }: { feature: Feature }) {
  const Icon = feature.icon
  return (
    <a
      href={`#/feature/${feature.slug}`}
      className="group flex aspect-square flex-col justify-between rounded-base border-2 border-border bg-white p-3 shadow-shadow transition-all hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none active:translate-x-boxShadowX active:translate-y-boxShadowY active:shadow-none sm:p-5"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-base border-2 border-border bg-neutral-100 sm:size-12">
        <Icon className="size-4.5 sm:size-6" />
      </span>
      <span>
        <span className="block font-heading text-sm leading-tight font-extrabold sm:text-lg">{feature.title}</span>
        <span className="mt-1 line-clamp-2 text-[11px] leading-snug font-medium text-neutral-600 sm:line-clamp-3 sm:text-sm">
          {feature.description}
        </span>
      </span>
      <span className="flex items-center justify-between rounded-base border-2 border-border bg-main px-2 py-1 text-[11px] font-bold text-black sm:px-3 sm:py-2 sm:text-sm">
        Open
        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1 sm:size-4" />
      </span>
    </a>
  )
}

const FACTS = ['Raspberry Pi 3B+ gateway · SocketCAN', 'Arduino ECU · MCP2515', 'CAN 500 kbit/s']

export function HomePage() {
  return (
    <div className="animate-in duration-500 fade-in slide-in-from-bottom-2">
      <section className="pt-10 pb-8 sm:pt-14 sm:pb-10">
        <Badge className="bg-main px-4 py-2 text-sm font-bold sm:text-base">PFE topic · ACTIA Engineering Services</Badge>
        <h1 className="mt-5 max-w-3xl font-heading text-3xl leading-tight font-black tracking-tight sm:text-5xl sm:leading-tight">
          Remote configuration of an ECU over{' '}
          <span className="inline-block -rotate-1 rounded-base border-2 border-border bg-main px-2 shadow-shadow">CAN</span>
        </h1>
        <div className="mt-6 max-w-3xl rounded-base border-2 border-border bg-white p-5 text-[15px] leading-relaxed font-medium shadow-shadow sm:text-base">
          <p>
            A gateway between this web interface and a vehicle CAN bus. A Raspberry Pi reads the traffic of an ECU and
            changes its settings remotely. Here, the ECU is an Arduino acting as a fuel tank ECU.
          </p>
          <p className="mt-3">
            <strong className="font-extrabold">Available now:</strong> live fuel level, low-fuel warning, remote
            setting of the warning threshold and of the status period, and a log of the CAN frames.
          </p>
          <p className="mt-3">
            <strong className="font-extrabold">Coming next:</strong> secure access, fault codes, parameters &amp;
            coding, and remote software update.
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-2.5">
          {FACTS.map((fact) => (
            <Badge key={fact} className="bg-white px-4 py-2 text-sm font-semibold sm:px-5 sm:text-[15px]">
              {fact}
            </Badge>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-end justify-between">
          <h2 className="font-heading text-lg font-black uppercase sm:text-xl">ECU features</h2>
          <p className="text-xs font-semibold text-neutral-600 sm:text-sm">
            1 implemented · {PLANNED_FEATURES.length} planned
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          <FuelTile />
          {PLANNED_FEATURES.map((feature) => (
            <PlannedTile key={feature.slug} feature={feature} />
          ))}
        </div>
      </section>
    </div>
  )
}
