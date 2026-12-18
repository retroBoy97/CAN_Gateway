import { ArrowLeft, Clock } from 'lucide-react'

import { buttonVariants } from '@/components/ui/button'
import type { Feature } from '@/features'

// The page of a planned feature: what it will do, and that it is not built yet
export function FeaturePage({ feature }: { feature: Feature }) {
  const Icon = feature.icon
  return (
    <div className="animate-in pt-6 duration-500 fade-in slide-in-from-bottom-2 sm:pt-10">
      <a href="#/" className={buttonVariants({ variant: 'neutral', size: 'sm' })}>
        <ArrowLeft />
        All features
      </a>

      <section className="mt-5 max-w-3xl rounded-base border-2 border-border bg-white p-6 shadow-shadow sm:mt-6 sm:p-10">
        <span className="grid size-12 place-items-center rounded-base border-2 border-border bg-neutral-100 shadow-[2px_2px_0_0_#000] sm:size-14">
          <Icon className="size-6 sm:size-7" />
        </span>
        <h1 className="mt-5 font-heading text-2xl font-black tracking-tight uppercase sm:mt-6 sm:text-4xl">
          {feature.title}
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed font-medium text-neutral-700 sm:mt-4 sm:text-base">
          {feature.details}
        </p>
        <p className="mt-6 flex items-center gap-2.5 rounded-base border-2 border-border bg-danger px-4 py-3 text-sm font-bold text-black sm:mt-8">
          <Clock className="size-4 shrink-0" />
          Will be implemented during the internship
        </p>
      </section>
    </div>
  )
}
